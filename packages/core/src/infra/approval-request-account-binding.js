import { resolveStorePath } from "../config/sessions/paths.js";
import { loadSessionStore } from "../config/sessions/store-load.js";
import { normalizeOptionalAccountId } from "../routing/account-id.js";
import { parseAgentSessionKey } from "../routing/session-key.js";
import { normalizeMessageChannel } from "../utils/message-channel.js";
function normalizeOptionalString(value) {
    const normalized = value?.trim();
    return normalized ? normalized : undefined;
}
function normalizeOptionalChannel(value) {
    return normalizeMessageChannel(value);
}
function resolvePersistedApprovalRequestSessionBinding(params) {
    const sessionKey = normalizeOptionalString(params.request.request.sessionKey);
    if (!sessionKey) {
        return null;
    }
    const parsed = parseAgentSessionKey(sessionKey);
    const agentId = parsed?.agentId ?? params.request.request.agentId ?? "main";
    const storePath = resolveStorePath(params.cfg.session?.store, { agentId });
    const store = loadSessionStore(storePath);
    const entry = store[sessionKey];
    if (!entry) {
        return null;
    }
    const channel = normalizeOptionalChannel(entry.origin?.provider ?? entry.lastChannel);
    const accountId = normalizeOptionalAccountId(entry.origin?.accountId ?? entry.lastAccountId);
    return channel || accountId ? { channel, accountId } : null;
}
export function resolveApprovalRequestAccountId(params) {
    const expectedChannel = normalizeOptionalChannel(params.channel);
    const turnSourceChannel = normalizeOptionalChannel(params.request.request.turnSourceChannel);
    if (expectedChannel && turnSourceChannel && turnSourceChannel !== expectedChannel) {
        return null;
    }
    const turnSourceAccountId = normalizeOptionalAccountId(params.request.request.turnSourceAccountId);
    if (turnSourceAccountId) {
        return turnSourceAccountId;
    }
    const sessionBinding = resolvePersistedApprovalRequestSessionBinding(params);
    const sessionChannel = sessionBinding?.channel;
    if (expectedChannel && sessionChannel && sessionChannel !== expectedChannel) {
        return null;
    }
    return sessionBinding?.accountId ?? null;
}
export function resolveApprovalRequestChannelAccountId(params) {
    const expectedChannel = normalizeOptionalChannel(params.channel);
    if (!expectedChannel) {
        return null;
    }
    const turnSourceChannel = normalizeOptionalChannel(params.request.request.turnSourceChannel);
    if (!turnSourceChannel || turnSourceChannel === expectedChannel) {
        return resolveApprovalRequestAccountId(params);
    }
    const sessionBinding = resolvePersistedApprovalRequestSessionBinding(params);
    return sessionBinding?.channel === expectedChannel ? (sessionBinding.accountId ?? null) : null;
}
export function doesApprovalRequestMatchChannelAccount(params) {
    const expectedChannel = normalizeOptionalChannel(params.channel);
    if (!expectedChannel) {
        return false;
    }
    const turnSourceChannel = normalizeOptionalChannel(params.request.request.turnSourceChannel);
    if (turnSourceChannel && turnSourceChannel !== expectedChannel) {
        return false;
    }
    const turnSourceAccountId = normalizeOptionalAccountId(params.request.request.turnSourceAccountId);
    const expectedAccountId = normalizeOptionalAccountId(params.accountId);
    if (turnSourceAccountId) {
        return !expectedAccountId || expectedAccountId === turnSourceAccountId;
    }
    const sessionBinding = resolvePersistedApprovalRequestSessionBinding(params);
    const sessionChannel = sessionBinding?.channel;
    if (sessionChannel && sessionChannel !== expectedChannel) {
        return false;
    }
    const boundAccountId = sessionBinding?.accountId;
    return !expectedAccountId || !boundAccountId || expectedAccountId === boundAccountId;
}
//# sourceMappingURL=approval-request-account-binding.js.map