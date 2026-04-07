import { sanitizeProviderReplayHistoryWithPlugin, validateProviderReplayTurnsWithPlugin, } from "../../plugins/provider-runtime.js";
import { hasInterSessionUserProvenance, normalizeInputProvenance, } from "../../sessions/input-provenance.js";
import { resolveImageSanitizationLimits } from "../image-sanitization.js";
import { downgradeOpenAIFunctionCallReasoningPairs, downgradeOpenAIReasoningBlocks, sanitizeGoogleTurnOrdering, sanitizeSessionMessagesImages, validateAnthropicTurns, validateGeminiTurns, } from "../pi-embedded-helpers.js";
import { sanitizeToolCallInputs, sanitizeToolUseResultPairing, stripToolResultDetails, } from "../session-transcript-repair.js";
import { resolveTranscriptPolicy } from "../transcript-policy.js";
import { makeZeroUsageSnapshot, normalizeUsage, } from "../usage.js";
import { log } from "./logger.js";
import { dropThinkingBlocks } from "./thinking.js";
const INTER_SESSION_PREFIX_BASE = "[Inter-session message]";
const MODEL_SNAPSHOT_CUSTOM_TYPE = "model-snapshot";
function buildInterSessionPrefix(message) {
    const provenance = normalizeInputProvenance(message.provenance);
    if (!provenance) {
        return INTER_SESSION_PREFIX_BASE;
    }
    const details = [
        provenance.sourceSessionKey ? `sourceSession=${provenance.sourceSessionKey}` : undefined,
        provenance.sourceChannel ? `sourceChannel=${provenance.sourceChannel}` : undefined,
        provenance.sourceTool ? `sourceTool=${provenance.sourceTool}` : undefined,
    ].filter(Boolean);
    if (details.length === 0) {
        return INTER_SESSION_PREFIX_BASE;
    }
    return `${INTER_SESSION_PREFIX_BASE} ${details.join(" ")}`;
}
function annotateInterSessionUserMessages(messages) {
    let touched = false;
    const out = [];
    for (const msg of messages) {
        if (!hasInterSessionUserProvenance(msg)) {
            out.push(msg);
            continue;
        }
        const prefix = buildInterSessionPrefix(msg);
        const user = msg;
        if (typeof user.content === "string") {
            if (user.content.startsWith(prefix)) {
                out.push(msg);
                continue;
            }
            touched = true;
            out.push({
                ...msg,
                content: `${prefix}\n${user.content}`,
            });
            continue;
        }
        if (!Array.isArray(user.content)) {
            out.push(msg);
            continue;
        }
        const textIndex = user.content.findIndex((block) => block &&
            typeof block === "object" &&
            block.type === "text" &&
            typeof block.text === "string");
        if (textIndex >= 0) {
            const existing = user.content[textIndex];
            if (existing.text.startsWith(prefix)) {
                out.push(msg);
                continue;
            }
            const nextContent = [...user.content];
            nextContent[textIndex] = {
                ...existing,
                text: `${prefix}\n${existing.text}`,
            };
            touched = true;
            out.push({
                ...msg,
                content: nextContent,
            });
            continue;
        }
        touched = true;
        out.push({
            ...msg,
            content: [{ type: "text", text: prefix }, ...user.content],
        });
    }
    return touched ? out : messages;
}
function describeAssistantContentKind(content) {
    if (Array.isArray(content)) {
        return "array";
    }
    if (content === null) {
        return "null";
    }
    return typeof content;
}
function canonicalizeAssistantHistoryMessages(params) {
    let touched = false;
    let repairedCount = 0;
    const repairedKinds = new Set();
    const out = [];
    for (const msg of params.messages) {
        if (!msg || typeof msg !== "object" || msg.role !== "assistant") {
            out.push(msg);
            continue;
        }
        const assistant = msg;
        if (Array.isArray(assistant.content)) {
            out.push(msg);
            continue;
        }
        // Session transcripts and custom stream boundaries have historically leaked
        // malformed assistant payloads. Repair them here so Pi replay only sees the
        // canonical array-based assistant content contract.
        const repairedText = typeof assistant.content === "string" ? assistant.content : "";
        out.push({
            ...assistant,
            content: [{ type: "text", text: repairedText }],
        });
        touched = true;
        repairedCount += 1;
        repairedKinds.add(describeAssistantContentKind(assistant.content));
    }
    if (!touched) {
        return params.messages;
    }
    log.warn(`sanitizeSessionHistory: canonicalized ${repairedCount} malformed assistant message(s) before replay ` +
        `session=${params.sessionId} contentKinds=${Array.from(repairedKinds).join(",")}`);
    return out;
}
function parseMessageTimestamp(value) {
    if (typeof value === "number" && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === "string") {
        const parsed = Date.parse(value);
        if (Number.isFinite(parsed)) {
            return parsed;
        }
    }
    return null;
}
function stripStaleAssistantUsageBeforeLatestCompaction(messages) {
    let latestCompactionSummaryIndex = -1;
    let latestCompactionTimestamp = null;
    for (let i = 0; i < messages.length; i += 1) {
        const entry = messages[i];
        if (entry?.role !== "compactionSummary") {
            continue;
        }
        latestCompactionSummaryIndex = i;
        latestCompactionTimestamp = parseMessageTimestamp(entry.timestamp ?? null);
    }
    if (latestCompactionSummaryIndex === -1) {
        return messages;
    }
    const out = [...messages];
    let touched = false;
    for (let i = 0; i < out.length; i += 1) {
        const candidate = out[i];
        if (!candidate || candidate.role !== "assistant") {
            continue;
        }
        if (!candidate.usage || typeof candidate.usage !== "object") {
            continue;
        }
        const messageTimestamp = parseMessageTimestamp(candidate.timestamp);
        const staleByTimestamp = latestCompactionTimestamp !== null &&
            messageTimestamp !== null &&
            messageTimestamp <= latestCompactionTimestamp;
        const staleByLegacyOrdering = i < latestCompactionSummaryIndex;
        if (!staleByTimestamp && !staleByLegacyOrdering) {
            continue;
        }
        // pi-coding-agent expects assistant usage to always be present during context
        // accounting. Keep stale snapshots structurally valid, but zeroed out.
        const candidateRecord = candidate;
        out[i] = {
            ...candidateRecord,
            usage: makeZeroUsageSnapshot(),
        };
        touched = true;
    }
    return touched ? out : messages;
}
function normalizeAssistantUsageSnapshot(usage) {
    const normalized = normalizeUsage((usage ?? undefined));
    if (!normalized) {
        return makeZeroUsageSnapshot();
    }
    const input = normalized.input ?? 0;
    const output = normalized.output ?? 0;
    const cacheRead = normalized.cacheRead ?? 0;
    const cacheWrite = normalized.cacheWrite ?? 0;
    const totalTokens = normalized.total ?? input + output + cacheRead + cacheWrite;
    const cost = normalizeAssistantUsageCost(usage);
    return {
        input,
        output,
        cacheRead,
        cacheWrite,
        totalTokens,
        ...(cost ? { cost } : {}),
    };
}
function normalizeAssistantUsageCost(usage) {
    const base = makeZeroUsageSnapshot().cost;
    if (!usage || typeof usage !== "object") {
        return undefined;
    }
    const rawCost = usage.cost;
    if (!rawCost || typeof rawCost !== "object") {
        return undefined;
    }
    const cost = rawCost;
    const inputRaw = toFiniteCostNumber(cost.input);
    const outputRaw = toFiniteCostNumber(cost.output);
    const cacheReadRaw = toFiniteCostNumber(cost.cacheRead);
    const cacheWriteRaw = toFiniteCostNumber(cost.cacheWrite);
    const totalRaw = toFiniteCostNumber(cost.total);
    if (inputRaw === undefined &&
        outputRaw === undefined &&
        cacheReadRaw === undefined &&
        cacheWriteRaw === undefined &&
        totalRaw === undefined) {
        return undefined;
    }
    const input = inputRaw ?? base.input;
    const output = outputRaw ?? base.output;
    const cacheRead = cacheReadRaw ?? base.cacheRead;
    const cacheWrite = cacheWriteRaw ?? base.cacheWrite;
    const total = totalRaw ?? input + output + cacheRead + cacheWrite;
    return { input, output, cacheRead, cacheWrite, total };
}
function toFiniteCostNumber(value) {
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
function ensureAssistantUsageSnapshots(messages) {
    if (messages.length === 0) {
        return messages;
    }
    let touched = false;
    const out = [...messages];
    for (let i = 0; i < out.length; i += 1) {
        const message = out[i];
        if (!message || message.role !== "assistant") {
            continue;
        }
        const normalizedUsage = normalizeAssistantUsageSnapshot(message.usage);
        const usageCost = message.usage && typeof message.usage === "object"
            ? message.usage.cost
            : undefined;
        const normalizedCost = normalizedUsage.cost;
        if (message.usage &&
            typeof message.usage === "object" &&
            message.usage.input === normalizedUsage.input &&
            message.usage.output === normalizedUsage.output &&
            message.usage.cacheRead === normalizedUsage.cacheRead &&
            message.usage.cacheWrite === normalizedUsage.cacheWrite &&
            message.usage.totalTokens === normalizedUsage.totalTokens &&
            ((normalizedCost &&
                usageCost &&
                typeof usageCost === "object" &&
                usageCost.input === normalizedCost.input &&
                usageCost.output === normalizedCost.output &&
                usageCost.cacheRead === normalizedCost.cacheRead &&
                usageCost.cacheWrite === normalizedCost.cacheWrite &&
                usageCost.total === normalizedCost.total) ||
                (!normalizedCost && usageCost === undefined))) {
            continue;
        }
        out[i] = {
            ...message,
            usage: normalizedUsage,
        };
        touched = true;
    }
    return touched ? out : messages;
}
function createProviderReplaySessionState(sessionManager) {
    return {
        getCustomEntries() {
            try {
                const customEntries = [];
                for (const entry of sessionManager.getEntries()) {
                    const candidate = entry;
                    if (candidate?.type !== "custom" || typeof candidate.customType !== "string") {
                        continue;
                    }
                    const customType = candidate.customType.trim();
                    if (!customType) {
                        continue;
                    }
                    customEntries.push({
                        customType,
                        data: candidate.data,
                    });
                }
                return customEntries;
            }
            catch {
                return [];
            }
        },
        appendCustomEntry(customType, data) {
            try {
                sessionManager.appendCustomEntry(customType, data);
            }
            catch {
                // ignore persistence failures
            }
        },
    };
}
function readLastModelSnapshot(sessionManager) {
    try {
        const entries = sessionManager.getEntries();
        for (let i = entries.length - 1; i >= 0; i -= 1) {
            const entry = entries[i];
            if (entry?.type !== "custom" || entry?.customType !== MODEL_SNAPSHOT_CUSTOM_TYPE) {
                continue;
            }
            const data = entry?.data;
            if (data && typeof data === "object") {
                return data;
            }
        }
    }
    catch {
        return null;
    }
    return null;
}
function appendModelSnapshot(sessionManager, data) {
    try {
        sessionManager.appendCustomEntry(MODEL_SNAPSHOT_CUSTOM_TYPE, data);
    }
    catch {
        // ignore persistence failures
    }
}
function isSameModelSnapshot(a, b) {
    const normalize = (value) => value ?? "";
    return (normalize(a.provider) === normalize(b.provider) &&
        normalize(a.modelApi) === normalize(b.modelApi) &&
        normalize(a.modelId) === normalize(b.modelId));
}
/**
 * Applies the generic replay-history cleanup pipeline before provider-owned
 * replay hooks run.
 */
export async function sanitizeSessionHistory(params) {
    // Keep docs/reference/transcript-hygiene.md in sync with any logic changes here.
    const policy = params.policy ??
        resolveTranscriptPolicy({
            modelApi: params.modelApi,
            provider: params.provider,
            modelId: params.modelId,
            config: params.config,
            workspaceDir: params.workspaceDir,
            env: params.env,
            model: params.model,
        });
    const withInterSessionMarkers = annotateInterSessionUserMessages(params.messages);
    const canonicalizedAssistantHistory = canonicalizeAssistantHistoryMessages({
        messages: withInterSessionMarkers,
        sessionId: params.sessionId,
    });
    const sanitizedImages = await sanitizeSessionMessagesImages(canonicalizedAssistantHistory, "session:history", {
        sanitizeMode: policy.sanitizeMode,
        sanitizeToolCallIds: policy.sanitizeToolCallIds,
        toolCallIdMode: policy.toolCallIdMode,
        preserveNativeAnthropicToolUseIds: policy.preserveNativeAnthropicToolUseIds,
        preserveSignatures: policy.preserveSignatures,
        sanitizeThoughtSignatures: policy.sanitizeThoughtSignatures,
        ...resolveImageSanitizationLimits(params.config),
    });
    const droppedThinking = policy.dropThinkingBlocks
        ? dropThinkingBlocks(sanitizedImages)
        : sanitizedImages;
    const sanitizedToolCalls = sanitizeToolCallInputs(droppedThinking, {
        allowedToolNames: params.allowedToolNames,
    });
    const repairedTools = policy.repairToolUseResultPairing
        ? sanitizeToolUseResultPairing(sanitizedToolCalls, {
            erroredAssistantResultPolicy: "drop",
        })
        : sanitizedToolCalls;
    const sanitizedToolResults = stripToolResultDetails(repairedTools);
    const sanitizedCompactionUsage = ensureAssistantUsageSnapshots(stripStaleAssistantUsageBeforeLatestCompaction(sanitizedToolResults));
    const isOpenAIResponsesApi = params.modelApi === "openai-responses" ||
        params.modelApi === "openai-codex-responses" ||
        params.modelApi === "azure-openai-responses";
    const hasSnapshot = Boolean(params.provider || params.modelApi || params.modelId);
    const priorSnapshot = hasSnapshot ? readLastModelSnapshot(params.sessionManager) : null;
    const modelChanged = priorSnapshot
        ? !isSameModelSnapshot(priorSnapshot, {
            timestamp: 0,
            provider: params.provider,
            modelApi: params.modelApi,
            modelId: params.modelId,
        })
        : false;
    const sanitizedOpenAI = isOpenAIResponsesApi
        ? downgradeOpenAIFunctionCallReasoningPairs(downgradeOpenAIReasoningBlocks(sanitizedCompactionUsage))
        : sanitizedCompactionUsage;
    const provider = params.provider?.trim();
    const providerSanitized = provider && provider.length > 0
        ? await sanitizeProviderReplayHistoryWithPlugin({
            provider,
            config: params.config,
            workspaceDir: params.workspaceDir,
            env: params.env,
            context: {
                config: params.config,
                workspaceDir: params.workspaceDir,
                env: params.env,
                provider,
                modelId: params.modelId,
                modelApi: params.modelApi,
                model: params.model,
                sessionId: params.sessionId,
                messages: sanitizedOpenAI,
                allowedToolNames: params.allowedToolNames,
                sessionState: createProviderReplaySessionState(params.sessionManager),
            },
        })
        : undefined;
    const sanitizedWithProvider = providerSanitized ?? sanitizedOpenAI;
    if (hasSnapshot && (!priorSnapshot || modelChanged)) {
        appendModelSnapshot(params.sessionManager, {
            timestamp: Date.now(),
            provider: params.provider,
            modelApi: params.modelApi,
            modelId: params.modelId,
        });
    }
    if (!policy.applyGoogleTurnOrdering) {
        return sanitizedWithProvider;
    }
    // Strict OpenAI-compatible providers (vLLM, Gemma, etc.) also reject
    // conversations that start with an assistant turn (e.g. delivery-mirror
    // messages after /new). Provider hooks may already have applied a
    // provider-owned ordering rewrite above; keep this generic fallback for the
    // strict OpenAI-compatible path and for any provider that leaves assistant-
    // first repair to core. See #38962.
    return sanitizeGoogleTurnOrdering(sanitizedWithProvider);
}
/**
 * Runs provider-owned replay validation before falling back to the remaining
 * generic validator pipeline.
 */
export async function validateReplayTurns(params) {
    const policy = params.policy ??
        resolveTranscriptPolicy({
            modelApi: params.modelApi,
            provider: params.provider,
            modelId: params.modelId,
            config: params.config,
            workspaceDir: params.workspaceDir,
            env: params.env,
            model: params.model,
        });
    const provider = params.provider?.trim();
    if (provider) {
        const providerValidated = await validateProviderReplayTurnsWithPlugin({
            provider,
            config: params.config,
            workspaceDir: params.workspaceDir,
            env: params.env,
            context: {
                config: params.config,
                workspaceDir: params.workspaceDir,
                env: params.env,
                provider,
                modelId: params.modelId,
                modelApi: params.modelApi,
                model: params.model,
                sessionId: params.sessionId,
                messages: params.messages,
            },
        });
        if (providerValidated) {
            return providerValidated;
        }
    }
    const validatedGemini = policy.validateGeminiTurns
        ? validateGeminiTurns(params.messages)
        : params.messages;
    return policy.validateAnthropicTurns ? validateAnthropicTurns(validatedGemini) : validatedGemini;
}
//# sourceMappingURL=replay-history.js.map