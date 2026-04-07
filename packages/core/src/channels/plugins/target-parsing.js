import { normalizeChatChannelId } from "../registry.js";
import { getChannelPlugin, normalizeChannelId } from "./index.js";
function normalizeComparableThreadId(threadId) {
    if (typeof threadId === "number") {
        return Number.isFinite(threadId) ? Math.trunc(threadId) : undefined;
    }
    if (typeof threadId !== "string") {
        return undefined;
    }
    const trimmed = threadId.trim();
    return trimmed ? trimmed : undefined;
}
function parseWithPlugin(rawChannel, rawTarget) {
    const channel = normalizeChatChannelId(rawChannel) ?? normalizeChannelId(rawChannel);
    if (!channel) {
        return null;
    }
    return getChannelPlugin(channel)?.messaging?.parseExplicitTarget?.({ raw: rawTarget }) ?? null;
}
export function parseExplicitTargetForChannel(channel, rawTarget) {
    return parseWithPlugin(channel, rawTarget);
}
export function resolveComparableTargetForChannel(params) {
    const rawTo = params.rawTarget?.trim();
    if (!rawTo) {
        return null;
    }
    const parsed = parseExplicitTargetForChannel(params.channel, rawTo);
    const fallbackThreadId = normalizeComparableThreadId(params.fallbackThreadId);
    return {
        rawTo,
        to: parsed?.to ?? rawTo,
        threadId: normalizeComparableThreadId(parsed?.threadId ?? fallbackThreadId),
        chatType: parsed?.chatType,
    };
}
export function comparableChannelTargetsMatch(params) {
    const left = params.left;
    const right = params.right;
    if (!left || !right) {
        return false;
    }
    return left.to === right.to && left.threadId === right.threadId;
}
export function comparableChannelTargetsShareRoute(params) {
    const left = params.left;
    const right = params.right;
    if (!left || !right) {
        return false;
    }
    if (left.to !== right.to) {
        return false;
    }
    if (left.threadId == null || right.threadId == null) {
        return true;
    }
    return left.threadId === right.threadId;
}
//# sourceMappingURL=target-parsing.js.map