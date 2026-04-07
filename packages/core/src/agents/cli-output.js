import { isClaudeCliProvider } from "../../extensions/anthropic/api.js";
import { isRecord } from "../utils.js";
function extractJsonObjectCandidates(raw) {
    const candidates = [];
    let depth = 0;
    let start = -1;
    let inString = false;
    let escaped = false;
    for (let index = 0; index < raw.length; index += 1) {
        const char = raw[index] ?? "";
        if (escaped) {
            escaped = false;
            continue;
        }
        if (char === "\\") {
            if (inString) {
                escaped = true;
            }
            continue;
        }
        if (char === '"') {
            inString = !inString;
            continue;
        }
        if (inString) {
            continue;
        }
        if (char === "{") {
            if (depth === 0) {
                start = index;
            }
            depth += 1;
            continue;
        }
        if (char === "}" && depth > 0) {
            depth -= 1;
            if (depth === 0 && start >= 0) {
                candidates.push(raw.slice(start, index + 1));
                start = -1;
            }
        }
    }
    return candidates;
}
function parseJsonRecordCandidates(raw) {
    const parsedRecords = [];
    const trimmed = raw.trim();
    if (!trimmed) {
        return parsedRecords;
    }
    try {
        const parsed = JSON.parse(trimmed);
        if (isRecord(parsed)) {
            parsedRecords.push(parsed);
            return parsedRecords;
        }
    }
    catch {
        // Fall back to scanning for top-level JSON objects embedded in mixed output.
    }
    for (const candidate of extractJsonObjectCandidates(trimmed)) {
        try {
            const parsed = JSON.parse(candidate);
            if (isRecord(parsed)) {
                parsedRecords.push(parsed);
            }
        }
        catch {
            // Ignore malformed fragments and keep scanning remaining objects.
        }
    }
    return parsedRecords;
}
function toCliUsage(raw) {
    const pick = (key) => typeof raw[key] === "number" && raw[key] > 0 ? raw[key] : undefined;
    const totalInput = pick("input_tokens") ?? pick("inputTokens");
    const output = pick("output_tokens") ?? pick("outputTokens");
    const cacheRead = pick("cache_read_input_tokens") ??
        pick("cached_input_tokens") ??
        pick("cacheRead") ??
        pick("cached");
    const input = pick("input") ??
        (Object.hasOwn(raw, "cached") && typeof totalInput === "number"
            ? Math.max(0, totalInput - (cacheRead ?? 0))
            : totalInput);
    const cacheWrite = pick("cache_write_input_tokens") ?? pick("cacheWrite");
    const total = pick("total_tokens") ?? pick("total");
    if (!input && !output && !cacheRead && !cacheWrite && !total) {
        return undefined;
    }
    return { input, output, cacheRead, cacheWrite, total };
}
function readCliUsage(parsed) {
    if (isRecord(parsed.usage)) {
        const usage = toCliUsage(parsed.usage);
        if (usage) {
            return usage;
        }
    }
    if (isRecord(parsed.stats)) {
        return toCliUsage(parsed.stats);
    }
    return undefined;
}
function collectCliText(value) {
    if (!value) {
        return "";
    }
    if (typeof value === "string") {
        return value;
    }
    if (Array.isArray(value)) {
        return value.map((entry) => collectCliText(entry)).join("");
    }
    if (!isRecord(value)) {
        return "";
    }
    if (typeof value.response === "string") {
        return value.response;
    }
    if (typeof value.text === "string") {
        return value.text;
    }
    if (typeof value.result === "string") {
        return value.result;
    }
    if (typeof value.content === "string") {
        return value.content;
    }
    if (Array.isArray(value.content)) {
        return value.content.map((entry) => collectCliText(entry)).join("");
    }
    if (isRecord(value.message)) {
        return collectCliText(value.message);
    }
    return "";
}
function pickCliSessionId(parsed, backend) {
    const fields = backend.sessionIdFields ?? [
        "session_id",
        "sessionId",
        "conversation_id",
        "conversationId",
    ];
    for (const field of fields) {
        const value = parsed[field];
        if (typeof value === "string" && value.trim()) {
            return value.trim();
        }
    }
    return undefined;
}
export function parseCliJson(raw, backend) {
    const parsedRecords = parseJsonRecordCandidates(raw);
    if (parsedRecords.length === 0) {
        return null;
    }
    let sessionId;
    let usage;
    let text = "";
    let sawStructuredOutput = false;
    for (const parsed of parsedRecords) {
        sessionId = pickCliSessionId(parsed, backend) ?? sessionId;
        usage = readCliUsage(parsed) ?? usage;
        const nextText = collectCliText(parsed.message) ||
            collectCliText(parsed.content) ||
            collectCliText(parsed.result) ||
            collectCliText(parsed.response) ||
            collectCliText(parsed);
        const trimmedText = nextText.trim();
        if (trimmedText) {
            text = trimmedText;
            sawStructuredOutput = true;
            continue;
        }
        if (sessionId || usage) {
            sawStructuredOutput = true;
        }
    }
    if (!text && !sawStructuredOutput) {
        return null;
    }
    return { text, sessionId, usage };
}
function parseClaudeCliJsonlResult(params) {
    if (!isClaudeCliProvider(params.providerId)) {
        return null;
    }
    if (typeof params.parsed.type === "string" &&
        params.parsed.type === "result" &&
        typeof params.parsed.result === "string") {
        const resultText = params.parsed.result.trim();
        if (resultText) {
            return { text: resultText, sessionId: params.sessionId, usage: params.usage };
        }
        // Claude may finish with an empty result after tool-only work. Keep the
        // resolved session handle and usage instead of dropping them.
        return { text: "", sessionId: params.sessionId, usage: params.usage };
    }
    return null;
}
function parseClaudeCliStreamingDelta(params) {
    if (!isClaudeCliProvider(params.providerId)) {
        return null;
    }
    if (params.parsed.type !== "stream_event" || !isRecord(params.parsed.event)) {
        return null;
    }
    const event = params.parsed.event;
    if (event.type !== "content_block_delta" || !isRecord(event.delta)) {
        return null;
    }
    const delta = event.delta;
    if (delta.type !== "text_delta" || typeof delta.text !== "string") {
        return null;
    }
    if (!delta.text) {
        return null;
    }
    return {
        text: `${params.textSoFar}${delta.text}`,
        delta: delta.text,
        sessionId: params.sessionId,
        usage: params.usage,
    };
}
export function createCliJsonlStreamingParser(params) {
    let lineBuffer = "";
    let assistantText = "";
    let sessionId;
    let usage;
    const handleParsedRecord = (parsed) => {
        sessionId = pickCliSessionId(parsed, params.backend) ?? sessionId;
        if (!sessionId && typeof parsed.thread_id === "string") {
            sessionId = parsed.thread_id.trim();
        }
        if (isRecord(parsed.usage)) {
            usage = toCliUsage(parsed.usage) ?? usage;
        }
        const delta = parseClaudeCliStreamingDelta({
            providerId: params.providerId,
            parsed,
            textSoFar: assistantText,
            sessionId,
            usage,
        });
        if (!delta) {
            return;
        }
        assistantText = delta.text;
        params.onAssistantDelta(delta);
    };
    const flushLines = (flushPartial) => {
        while (true) {
            const newlineIndex = lineBuffer.indexOf("\n");
            if (newlineIndex < 0) {
                break;
            }
            const line = lineBuffer.slice(0, newlineIndex).trim();
            lineBuffer = lineBuffer.slice(newlineIndex + 1);
            if (!line) {
                continue;
            }
            for (const parsed of parseJsonRecordCandidates(line)) {
                handleParsedRecord(parsed);
            }
        }
        if (!flushPartial) {
            return;
        }
        const tail = lineBuffer.trim();
        lineBuffer = "";
        if (!tail) {
            return;
        }
        for (const parsed of parseJsonRecordCandidates(tail)) {
            handleParsedRecord(parsed);
        }
    };
    return {
        push(chunk) {
            if (!chunk) {
                return;
            }
            lineBuffer += chunk;
            flushLines(false);
        },
        finish() {
            flushLines(true);
        },
    };
}
export function parseCliJsonl(raw, backend, providerId) {
    const lines = raw
        .split(/\r?\n/g)
        .map((line) => line.trim())
        .filter(Boolean);
    if (lines.length === 0) {
        return null;
    }
    let sessionId;
    let usage;
    const texts = [];
    for (const line of lines) {
        for (const parsed of parseJsonRecordCandidates(line)) {
            if (!sessionId) {
                sessionId = pickCliSessionId(parsed, backend);
            }
            if (!sessionId && typeof parsed.thread_id === "string") {
                sessionId = parsed.thread_id.trim();
            }
            usage = readCliUsage(parsed) ?? usage;
            const claudeResult = parseClaudeCliJsonlResult({
                providerId,
                parsed,
                sessionId,
                usage,
            });
            if (claudeResult) {
                return claudeResult;
            }
            const item = isRecord(parsed.item) ? parsed.item : null;
            if (item && typeof item.text === "string") {
                const type = typeof item.type === "string" ? item.type.toLowerCase() : "";
                if (!type || type.includes("message")) {
                    texts.push(item.text);
                }
            }
        }
    }
    const text = texts.join("\n").trim();
    if (!text) {
        return null;
    }
    return { text, sessionId, usage };
}
export function parseCliOutput(params) {
    const outputMode = params.outputMode ?? "text";
    if (outputMode === "text") {
        return { text: params.raw.trim(), sessionId: params.fallbackSessionId };
    }
    if (outputMode === "jsonl") {
        return (parseCliJsonl(params.raw, params.backend, params.providerId) ?? {
            text: params.raw.trim(),
            sessionId: params.fallbackSessionId,
        });
    }
    return (parseCliJson(params.raw, params.backend) ?? {
        text: params.raw.trim(),
        sessionId: params.fallbackSessionId,
    });
}
//# sourceMappingURL=cli-output.js.map