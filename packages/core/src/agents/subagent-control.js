import crypto from "node:crypto";
import { clearSessionQueues } from "../auto-reply/reply/queue.js";
import { resolveSubagentLabel, resolveSubagentTargetFromRuns, sortSubagentRuns, } from "../auto-reply/reply/subagents-utils.js";
import { loadSessionStore, resolveStorePath, updateSessionStore } from "../config/sessions.js";
import { callGateway } from "../gateway/call.js";
import { logVerbose } from "../globals.js";
import { isSubagentSessionKey, parseAgentSessionKey, } from "../routing/session-key.js";
import { formatDurationCompact, formatTokenUsageDisplay, resolveTotalTokens, truncateLine, } from "../shared/subagents-format.js";
import { INTERNAL_MESSAGE_CHANNEL } from "../utils/message-channel.js";
import { AGENT_LANE_SUBAGENT } from "./lanes.js";
import { resolveModelDisplayName, resolveModelDisplayRef } from "./model-selection-display.js";
import { abortEmbeddedPiRun } from "./pi-embedded.js";
import { readLatestAssistantReplySnapshot, waitForAgentRunAndReadUpdatedAssistantReply, } from "./run-wait.js";
import { resolveStoredSubagentCapabilities } from "./subagent-capabilities.js";
import { subagentRuns } from "./subagent-registry-memory.js";
import { countPendingDescendantRunsFromRuns } from "./subagent-registry-queries.js";
import { getSubagentRunsSnapshotForRead } from "./subagent-registry-state.js";
import { clearSubagentRunSteerRestart, countPendingDescendantRuns, getLatestSubagentRunByChildSessionKey, getSubagentSessionRuntimeMs, getSubagentSessionStartedAt, listSubagentRunsForController, markSubagentRunTerminated, markSubagentRunForSteerRestart, replaceSubagentRunAfterSteer, } from "./subagent-registry.js";
import { resolveInternalSessionKey, resolveMainSessionAlias } from "./tools/sessions-helpers.js";
export const DEFAULT_RECENT_MINUTES = 30;
export const MAX_RECENT_MINUTES = 24 * 60;
export const MAX_STEER_MESSAGE_CHARS = 4_000;
export const STEER_RATE_LIMIT_MS = 2_000;
export const STEER_ABORT_SETTLE_TIMEOUT_MS = 5_000;
const SUBAGENT_REPLY_HISTORY_LIMIT = 50;
const steerRateLimit = new Map();
const defaultSubagentControlDeps = {
    callGateway,
};
let subagentControlDeps = defaultSubagentControlDeps;
function resolveStorePathForKey(cfg, key, parsed) {
    return resolveStorePath(cfg.session?.store, {
        agentId: parsed?.agentId,
    });
}
export function resolveSessionEntryForKey(params) {
    const parsed = parseAgentSessionKey(params.key);
    const storePath = resolveStorePathForKey(params.cfg, params.key, parsed);
    let store = params.cache.get(storePath);
    if (!store) {
        store = loadSessionStore(storePath);
        params.cache.set(storePath, store);
    }
    return {
        storePath,
        entry: store[params.key],
    };
}
export function resolveSubagentController(params) {
    const { mainKey, alias } = resolveMainSessionAlias(params.cfg);
    const callerRaw = params.agentSessionKey?.trim() || alias;
    const callerSessionKey = resolveInternalSessionKey({
        key: callerRaw,
        alias,
        mainKey,
    });
    if (!isSubagentSessionKey(callerSessionKey)) {
        return {
            controllerSessionKey: callerSessionKey,
            callerSessionKey,
            callerIsSubagent: false,
            controlScope: "children",
        };
    }
    const capabilities = resolveStoredSubagentCapabilities(callerSessionKey, {
        cfg: params.cfg,
    });
    return {
        controllerSessionKey: callerSessionKey,
        callerSessionKey,
        callerIsSubagent: true,
        controlScope: capabilities.controlScope,
    };
}
export function listControlledSubagentRuns(controllerSessionKey) {
    const key = controllerSessionKey.trim();
    if (!key) {
        return [];
    }
    const snapshot = getSubagentRunsSnapshotForRead(subagentRuns);
    const latestByChildSessionKey = buildLatestSubagentRunIndex(snapshot).latestByChildSessionKey;
    const filtered = Array.from(latestByChildSessionKey.values()).filter((entry) => {
        const latestControllerSessionKey = entry.controllerSessionKey?.trim() || entry.requesterSessionKey?.trim();
        return latestControllerSessionKey === key;
    });
    return sortSubagentRuns(filtered);
}
function buildLatestSubagentRunIndex(runs) {
    const latestByChildSessionKey = new Map();
    for (const entry of runs.values()) {
        const childSessionKey = entry.childSessionKey?.trim();
        if (!childSessionKey) {
            continue;
        }
        const existing = latestByChildSessionKey.get(childSessionKey);
        if (!existing || entry.createdAt > existing.createdAt) {
            latestByChildSessionKey.set(childSessionKey, entry);
        }
    }
    const childSessionsByController = new Map();
    for (const [childSessionKey, entry] of latestByChildSessionKey.entries()) {
        const controllerSessionKey = entry.controllerSessionKey?.trim() || entry.requesterSessionKey?.trim();
        if (!controllerSessionKey) {
            continue;
        }
        const existing = childSessionsByController.get(controllerSessionKey);
        if (existing) {
            existing.push(childSessionKey);
            continue;
        }
        childSessionsByController.set(controllerSessionKey, [childSessionKey]);
    }
    for (const childSessions of childSessionsByController.values()) {
        childSessions.sort();
    }
    return {
        latestByChildSessionKey,
        childSessionsByController,
    };
}
export function createPendingDescendantCounter(runsSnapshot) {
    const pendingDescendantCache = new Map();
    return (sessionKey) => {
        if (pendingDescendantCache.has(sessionKey)) {
            return pendingDescendantCache.get(sessionKey) ?? 0;
        }
        const pending = Math.max(0, runsSnapshot
            ? countPendingDescendantRunsFromRuns(runsSnapshot, sessionKey)
            : countPendingDescendantRuns(sessionKey));
        pendingDescendantCache.set(sessionKey, pending);
        return pending;
    };
}
export function isActiveSubagentRun(entry, pendingDescendantCount) {
    return !entry.endedAt || pendingDescendantCount(entry.childSessionKey) > 0;
}
function resolveRunStatus(entry, options) {
    const pendingDescendants = Math.max(0, options?.pendingDescendants ?? 0);
    if (pendingDescendants > 0) {
        const childLabel = pendingDescendants === 1 ? "child" : "children";
        return `active (waiting on ${pendingDescendants} ${childLabel})`;
    }
    if (!entry.endedAt) {
        return "running";
    }
    const status = entry.outcome?.status ?? "done";
    if (status === "ok") {
        return "done";
    }
    if (status === "error") {
        return "failed";
    }
    return status;
}
function resolveModelRef(entry, fallbackModel) {
    return resolveModelDisplayRef({
        runtimeProvider: entry?.modelProvider,
        runtimeModel: entry?.model,
        overrideProvider: entry?.providerOverride,
        overrideModel: entry?.modelOverride,
        fallbackModel,
    });
}
function resolveModelDisplay(entry, fallbackModel) {
    return resolveModelDisplayName({
        runtimeProvider: entry?.modelProvider,
        runtimeModel: entry?.model,
        overrideProvider: entry?.providerOverride,
        overrideModel: entry?.modelOverride,
        fallbackModel,
    });
}
function buildListText(params) {
    const lines = [];
    lines.push("active subagents:");
    if (params.active.length === 0) {
        lines.push("(none)");
    }
    else {
        lines.push(...params.active.map((entry) => entry.line));
    }
    lines.push("");
    lines.push(`recent (last ${params.recentMinutes}m):`);
    if (params.recent.length === 0) {
        lines.push("(none)");
    }
    else {
        lines.push(...params.recent.map((entry) => entry.line));
    }
    return lines.join("\n");
}
export function buildSubagentList(params) {
    const now = Date.now();
    const recentCutoff = now - params.recentMinutes * 60_000;
    const dedupedRuns = [];
    const seenChildSessionKeys = new Set();
    for (const entry of sortSubagentRuns(params.runs)) {
        if (seenChildSessionKeys.has(entry.childSessionKey)) {
            continue;
        }
        seenChildSessionKeys.add(entry.childSessionKey);
        dedupedRuns.push(entry);
    }
    const cache = new Map();
    const snapshot = getSubagentRunsSnapshotForRead(subagentRuns);
    const { childSessionsByController } = buildLatestSubagentRunIndex(snapshot);
    const pendingDescendantCount = createPendingDescendantCounter(snapshot);
    let index = 1;
    const buildListEntry = (entry, runtimeMs) => {
        const sessionEntry = resolveSessionEntryForKey({
            cfg: params.cfg,
            key: entry.childSessionKey,
            cache,
        }).entry;
        const totalTokens = resolveTotalTokens(sessionEntry);
        const usageText = formatTokenUsageDisplay(sessionEntry);
        const pendingDescendants = pendingDescendantCount(entry.childSessionKey);
        const status = resolveRunStatus(entry, {
            pendingDescendants,
        });
        const childSessions = childSessionsByController.get(entry.childSessionKey) ?? [];
        const runtime = formatDurationCompact(runtimeMs) ?? "n/a";
        const label = truncateLine(resolveSubagentLabel(entry), 48);
        const task = truncateLine(entry.task.trim(), params.taskMaxChars ?? 72);
        const line = `${index}. ${label} (${resolveModelDisplay(sessionEntry, entry.model)}, ${runtime}${usageText ? `, ${usageText}` : ""}) ${status}${task.toLowerCase() !== label.toLowerCase() ? ` - ${task}` : ""}`;
        const view = {
            index,
            line,
            runId: entry.runId,
            sessionKey: entry.childSessionKey,
            label,
            task,
            status,
            pendingDescendants,
            runtime,
            runtimeMs,
            ...(childSessions.length > 0 ? { childSessions } : {}),
            model: resolveModelRef(sessionEntry, entry.model),
            totalTokens,
            startedAt: getSubagentSessionStartedAt(entry),
            ...(entry.endedAt ? { endedAt: entry.endedAt } : {}),
        };
        index += 1;
        return view;
    };
    const active = dedupedRuns
        .filter((entry) => isActiveSubagentRun(entry, pendingDescendantCount))
        .map((entry) => buildListEntry(entry, getSubagentSessionRuntimeMs(entry, now) ?? 0));
    const recent = dedupedRuns
        .filter((entry) => !isActiveSubagentRun(entry, pendingDescendantCount) &&
        !!entry.endedAt &&
        (entry.endedAt ?? 0) >= recentCutoff)
        .map((entry) => buildListEntry(entry, getSubagentSessionRuntimeMs(entry, entry.endedAt ?? now) ?? 0));
    return {
        total: dedupedRuns.length,
        active,
        recent,
        text: buildListText({ active, recent, recentMinutes: params.recentMinutes }),
    };
}
function ensureControllerOwnsRun(params) {
    const owner = params.entry.controllerSessionKey?.trim() || params.entry.requesterSessionKey;
    if (owner === params.controller.controllerSessionKey) {
        return undefined;
    }
    return "Subagents can only control runs spawned from their own session.";
}
async function killSubagentRun(params) {
    if (params.entry.endedAt) {
        return { killed: false };
    }
    const childSessionKey = params.entry.childSessionKey;
    const resolved = resolveSessionEntryForKey({
        cfg: params.cfg,
        key: childSessionKey,
        cache: params.cache,
    });
    const sessionId = resolved.entry?.sessionId;
    const aborted = sessionId ? abortEmbeddedPiRun(sessionId) : false;
    const cleared = clearSessionQueues([childSessionKey, sessionId]);
    if (cleared.followupCleared > 0 || cleared.laneCleared > 0) {
        logVerbose(`subagents control kill: cleared followups=${cleared.followupCleared} lane=${cleared.laneCleared} keys=${cleared.keys.join(",")}`);
    }
    if (resolved.entry) {
        try {
            await updateSessionStore(resolved.storePath, (store) => {
                const current = store[childSessionKey];
                if (!current) {
                    return;
                }
                current.abortedLastRun = true;
                current.updatedAt = Date.now();
                store[childSessionKey] = current;
            });
        }
        catch (error) {
            logVerbose(`subagents control kill: failed to persist abortedLastRun for ${childSessionKey}: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    const marked = markSubagentRunTerminated({
        runId: params.entry.runId,
        childSessionKey,
        reason: "killed",
    });
    const killed = marked > 0 || aborted || cleared.followupCleared > 0 || cleared.laneCleared > 0;
    return { killed, sessionId };
}
async function cascadeKillChildren(params) {
    const childRunsBySessionKey = new Map();
    for (const run of listSubagentRunsForController(params.parentChildSessionKey)) {
        const childKey = run.childSessionKey?.trim();
        if (!childKey) {
            continue;
        }
        const latest = getLatestSubagentRunByChildSessionKey(childKey);
        const latestControllerSessionKey = latest?.controllerSessionKey?.trim() || latest?.requesterSessionKey?.trim();
        if (!latest ||
            latest.runId !== run.runId ||
            latestControllerSessionKey !== params.parentChildSessionKey) {
            continue;
        }
        const existing = childRunsBySessionKey.get(childKey);
        if (!existing || run.createdAt >= existing.createdAt) {
            childRunsBySessionKey.set(childKey, run);
        }
    }
    const childRuns = Array.from(childRunsBySessionKey.values());
    const seenChildSessionKeys = params.seenChildSessionKeys ?? new Set();
    let killed = 0;
    const labels = [];
    for (const run of childRuns) {
        const childKey = run.childSessionKey?.trim();
        if (!childKey || seenChildSessionKeys.has(childKey)) {
            continue;
        }
        seenChildSessionKeys.add(childKey);
        if (!run.endedAt) {
            const stopResult = await killSubagentRun({
                cfg: params.cfg,
                entry: run,
                cache: params.cache,
            });
            if (stopResult.killed) {
                killed += 1;
                labels.push(resolveSubagentLabel(run));
            }
        }
        const cascade = await cascadeKillChildren({
            cfg: params.cfg,
            parentChildSessionKey: childKey,
            cache: params.cache,
            seenChildSessionKeys,
        });
        killed += cascade.killed;
        labels.push(...cascade.labels);
    }
    return { killed, labels };
}
export async function killAllControlledSubagentRuns(params) {
    if (params.controller.controlScope !== "children") {
        return {
            status: "forbidden",
            error: "Leaf subagents cannot control other sessions.",
            killed: 0,
            labels: [],
        };
    }
    const cache = new Map();
    const seenChildSessionKeys = new Set();
    const killedLabels = [];
    let killed = 0;
    for (const entry of params.runs) {
        const childKey = entry.childSessionKey?.trim();
        if (!childKey || seenChildSessionKeys.has(childKey)) {
            continue;
        }
        const currentEntry = getLatestSubagentRunByChildSessionKey(childKey);
        if (!currentEntry || currentEntry.runId !== entry.runId) {
            continue;
        }
        seenChildSessionKeys.add(childKey);
        if (!currentEntry.endedAt) {
            const stopResult = await killSubagentRun({ cfg: params.cfg, entry: currentEntry, cache });
            if (stopResult.killed) {
                killed += 1;
                killedLabels.push(resolveSubagentLabel(currentEntry));
            }
        }
        const cascade = await cascadeKillChildren({
            cfg: params.cfg,
            parentChildSessionKey: childKey,
            cache,
            seenChildSessionKeys,
        });
        killed += cascade.killed;
        killedLabels.push(...cascade.labels);
    }
    return { status: "ok", killed, labels: killedLabels };
}
export async function killControlledSubagentRun(params) {
    const ownershipError = ensureControllerOwnsRun({
        controller: params.controller,
        entry: params.entry,
    });
    if (ownershipError) {
        return {
            status: "forbidden",
            runId: params.entry.runId,
            sessionKey: params.entry.childSessionKey,
            error: ownershipError,
        };
    }
    if (params.controller.controlScope !== "children") {
        return {
            status: "forbidden",
            runId: params.entry.runId,
            sessionKey: params.entry.childSessionKey,
            error: "Leaf subagents cannot control other sessions.",
        };
    }
    const currentEntry = getLatestSubagentRunByChildSessionKey(params.entry.childSessionKey);
    if (!currentEntry || currentEntry.runId !== params.entry.runId) {
        return {
            status: "done",
            runId: params.entry.runId,
            sessionKey: params.entry.childSessionKey,
            label: resolveSubagentLabel(params.entry),
            text: `${resolveSubagentLabel(params.entry)} is already finished.`,
        };
    }
    const killCache = new Map();
    const stopResult = await killSubagentRun({
        cfg: params.cfg,
        entry: currentEntry,
        cache: killCache,
    });
    const seenChildSessionKeys = new Set();
    const targetChildKey = params.entry.childSessionKey?.trim();
    if (targetChildKey) {
        seenChildSessionKeys.add(targetChildKey);
    }
    const cascade = await cascadeKillChildren({
        cfg: params.cfg,
        parentChildSessionKey: params.entry.childSessionKey,
        cache: killCache,
        seenChildSessionKeys,
    });
    if (!stopResult.killed && cascade.killed === 0) {
        return {
            status: "done",
            runId: params.entry.runId,
            sessionKey: params.entry.childSessionKey,
            label: resolveSubagentLabel(params.entry),
            text: `${resolveSubagentLabel(params.entry)} is already finished.`,
        };
    }
    const cascadeText = cascade.killed > 0 ? ` (+ ${cascade.killed} descendant${cascade.killed === 1 ? "" : "s"})` : "";
    return {
        status: "ok",
        runId: params.entry.runId,
        sessionKey: params.entry.childSessionKey,
        label: resolveSubagentLabel(params.entry),
        cascadeKilled: cascade.killed,
        cascadeLabels: cascade.killed > 0 ? cascade.labels : undefined,
        text: stopResult.killed
            ? `killed ${resolveSubagentLabel(params.entry)}${cascadeText}.`
            : `killed ${cascade.killed} descendant${cascade.killed === 1 ? "" : "s"} of ${resolveSubagentLabel(params.entry)}.`,
    };
}
export async function killSubagentRunAdmin(params) {
    const targetSessionKey = params.sessionKey.trim();
    if (!targetSessionKey) {
        return { found: false, killed: false };
    }
    const entry = getLatestSubagentRunByChildSessionKey(targetSessionKey);
    if (!entry) {
        return { found: false, killed: false };
    }
    const killCache = new Map();
    const stopResult = await killSubagentRun({
        cfg: params.cfg,
        entry,
        cache: killCache,
    });
    const seenChildSessionKeys = new Set([targetSessionKey]);
    const cascade = await cascadeKillChildren({
        cfg: params.cfg,
        parentChildSessionKey: targetSessionKey,
        cache: killCache,
        seenChildSessionKeys,
    });
    return {
        found: true,
        killed: stopResult.killed || cascade.killed > 0,
        runId: entry.runId,
        sessionKey: entry.childSessionKey,
        cascadeKilled: cascade.killed,
        cascadeLabels: cascade.killed > 0 ? cascade.labels : undefined,
    };
}
export async function steerControlledSubagentRun(params) {
    const ownershipError = ensureControllerOwnsRun({
        controller: params.controller,
        entry: params.entry,
    });
    if (ownershipError) {
        return {
            status: "forbidden",
            runId: params.entry.runId,
            sessionKey: params.entry.childSessionKey,
            error: ownershipError,
        };
    }
    if (params.controller.controlScope !== "children") {
        return {
            status: "forbidden",
            runId: params.entry.runId,
            sessionKey: params.entry.childSessionKey,
            error: "Leaf subagents cannot control other sessions.",
        };
    }
    const targetHasPendingDescendants = countPendingDescendantRuns(params.entry.childSessionKey) > 0;
    if (params.entry.endedAt && !targetHasPendingDescendants) {
        return {
            status: "done",
            runId: params.entry.runId,
            sessionKey: params.entry.childSessionKey,
            text: `${resolveSubagentLabel(params.entry)} is already finished.`,
        };
    }
    if (params.controller.callerSessionKey === params.entry.childSessionKey) {
        return {
            status: "forbidden",
            runId: params.entry.runId,
            sessionKey: params.entry.childSessionKey,
            error: "Subagents cannot steer themselves.",
        };
    }
    const currentEntry = getLatestSubagentRunByChildSessionKey(params.entry.childSessionKey);
    const currentHasPendingDescendants = currentEntry && countPendingDescendantRuns(currentEntry.childSessionKey) > 0;
    if (!currentEntry ||
        currentEntry.runId !== params.entry.runId ||
        (currentEntry.endedAt && !currentHasPendingDescendants)) {
        return {
            status: "done",
            runId: params.entry.runId,
            sessionKey: params.entry.childSessionKey,
            text: `${resolveSubagentLabel(params.entry)} is already finished.`,
        };
    }
    const rateKey = `${params.controller.callerSessionKey}:${params.entry.childSessionKey}`;
    if (process.env.VITEST !== "true") {
        const now = Date.now();
        const lastSentAt = steerRateLimit.get(rateKey) ?? 0;
        if (now - lastSentAt < STEER_RATE_LIMIT_MS) {
            return {
                status: "rate_limited",
                runId: params.entry.runId,
                sessionKey: params.entry.childSessionKey,
                error: "Steer rate limit exceeded. Wait a moment before sending another steer.",
            };
        }
        steerRateLimit.set(rateKey, now);
    }
    markSubagentRunForSteerRestart(params.entry.runId);
    const targetSession = resolveSessionEntryForKey({
        cfg: params.cfg,
        key: params.entry.childSessionKey,
        cache: new Map(),
    });
    const sessionId = typeof targetSession.entry?.sessionId === "string" && targetSession.entry.sessionId.trim()
        ? targetSession.entry.sessionId.trim()
        : undefined;
    if (sessionId) {
        abortEmbeddedPiRun(sessionId);
    }
    const cleared = clearSessionQueues([params.entry.childSessionKey, sessionId]);
    if (cleared.followupCleared > 0 || cleared.laneCleared > 0) {
        logVerbose(`subagents control steer: cleared followups=${cleared.followupCleared} lane=${cleared.laneCleared} keys=${cleared.keys.join(",")}`);
    }
    try {
        await subagentControlDeps.callGateway({
            method: "agent.wait",
            params: {
                runId: params.entry.runId,
                timeoutMs: STEER_ABORT_SETTLE_TIMEOUT_MS,
            },
            timeoutMs: STEER_ABORT_SETTLE_TIMEOUT_MS + 2_000,
        });
    }
    catch {
        // Continue even if wait fails; steer should still be attempted.
    }
    const idempotencyKey = crypto.randomUUID();
    let runId = idempotencyKey;
    try {
        const response = await subagentControlDeps.callGateway({
            method: "agent",
            params: {
                message: params.message,
                sessionKey: params.entry.childSessionKey,
                sessionId,
                idempotencyKey,
                deliver: false,
                channel: INTERNAL_MESSAGE_CHANNEL,
                lane: AGENT_LANE_SUBAGENT,
                timeout: 0,
            },
            timeoutMs: 10_000,
        });
        if (typeof response?.runId === "string" && response.runId) {
            runId = response.runId;
        }
    }
    catch (err) {
        clearSubagentRunSteerRestart(params.entry.runId);
        const error = err instanceof Error ? err.message : String(err);
        return {
            status: "error",
            runId,
            sessionKey: params.entry.childSessionKey,
            sessionId,
            error,
        };
    }
    const replaced = replaceSubagentRunAfterSteer({
        previousRunId: params.entry.runId,
        nextRunId: runId,
        fallback: params.entry,
        runTimeoutSeconds: params.entry.runTimeoutSeconds ?? 0,
    });
    if (!replaced) {
        clearSubagentRunSteerRestart(params.entry.runId);
        return {
            status: "error",
            runId,
            sessionKey: params.entry.childSessionKey,
            sessionId,
            error: "failed to replace steered subagent run",
        };
    }
    return {
        status: "accepted",
        runId,
        sessionKey: params.entry.childSessionKey,
        sessionId,
        mode: "restart",
        label: resolveSubagentLabel(params.entry),
        text: `steered ${resolveSubagentLabel(params.entry)}.`,
    };
}
export async function sendControlledSubagentMessage(params) {
    const ownershipError = ensureControllerOwnsRun({
        controller: params.controller,
        entry: params.entry,
    });
    if (ownershipError) {
        return { status: "forbidden", error: ownershipError };
    }
    if (params.controller.controlScope !== "children") {
        return {
            status: "forbidden",
            error: "Leaf subagents cannot control other sessions.",
        };
    }
    const currentEntry = getLatestSubagentRunByChildSessionKey(params.entry.childSessionKey);
    if (!currentEntry || currentEntry.runId !== params.entry.runId) {
        return {
            status: "done",
            runId: params.entry.runId,
            text: `${resolveSubagentLabel(params.entry)} is already finished.`,
        };
    }
    const targetSessionKey = params.entry.childSessionKey;
    const parsed = parseAgentSessionKey(targetSessionKey);
    const storePath = resolveStorePath(params.cfg.session?.store, { agentId: parsed?.agentId });
    const store = loadSessionStore(storePath);
    const targetSessionEntry = store[targetSessionKey];
    const targetSessionId = typeof targetSessionEntry?.sessionId === "string" && targetSessionEntry.sessionId.trim()
        ? targetSessionEntry.sessionId.trim()
        : undefined;
    const idempotencyKey = crypto.randomUUID();
    let runId = idempotencyKey;
    try {
        const baselineReply = await readLatestAssistantReplySnapshot({
            sessionKey: targetSessionKey,
            limit: SUBAGENT_REPLY_HISTORY_LIMIT,
            callGateway: subagentControlDeps.callGateway,
        });
        const response = await subagentControlDeps.callGateway({
            method: "agent",
            params: {
                message: params.message,
                sessionKey: targetSessionKey,
                sessionId: targetSessionId,
                idempotencyKey,
                deliver: false,
                channel: INTERNAL_MESSAGE_CHANNEL,
                lane: AGENT_LANE_SUBAGENT,
                timeout: 0,
            },
            timeoutMs: 10_000,
        });
        const responseRunId = typeof response?.runId === "string" ? response.runId : undefined;
        if (responseRunId) {
            runId = responseRunId;
        }
        const result = await waitForAgentRunAndReadUpdatedAssistantReply({
            runId,
            sessionKey: targetSessionKey,
            timeoutMs: 30_000,
            limit: SUBAGENT_REPLY_HISTORY_LIMIT,
            baseline: baselineReply,
            callGateway: subagentControlDeps.callGateway,
        });
        if (result.status === "timeout") {
            return { status: "timeout", runId };
        }
        if (result.status === "error") {
            return {
                status: "error",
                runId,
                error: result.error ?? "unknown error",
            };
        }
        return { status: "ok", runId, replyText: result.replyText };
    }
    catch (err) {
        const error = err instanceof Error ? err.message : String(err);
        return { status: "error", runId, error };
    }
}
export function resolveControlledSubagentTarget(runs, token, options) {
    return resolveSubagentTargetFromRuns({
        runs,
        token,
        recentWindowMinutes: options?.recentMinutes ?? DEFAULT_RECENT_MINUTES,
        label: (entry) => resolveSubagentLabel(entry),
        isActive: options?.isActive,
        errors: {
            missingTarget: "Missing subagent target.",
            invalidIndex: (value) => `Invalid subagent index: ${value}`,
            unknownSession: (value) => `Unknown subagent session: ${value}`,
            ambiguousLabel: (value) => `Ambiguous subagent label: ${value}`,
            ambiguousLabelPrefix: (value) => `Ambiguous subagent label prefix: ${value}`,
            ambiguousRunIdPrefix: (value) => `Ambiguous subagent run id prefix: ${value}`,
            unknownTarget: (value) => `Unknown subagent target: ${value}`,
        },
    });
}
export const __testing = {
    setDepsForTest(overrides) {
        subagentControlDeps = overrides
            ? {
                ...defaultSubagentControlDeps,
                ...overrides,
            }
            : defaultSubagentControlDeps;
    },
};
//# sourceMappingURL=subagent-control.js.map