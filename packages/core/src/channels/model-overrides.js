import { normalizeMessageChannel } from "../utils/message-channel.js";
import { buildChannelKeyCandidates, normalizeChannelSlug, resolveChannelEntryMatchWithFallback, } from "./channel-config.js";
import { normalizeChatType } from "./chat-type.js";
import { getChannelPlugin } from "./plugins/registry.js";
import { resolveSessionConversation, resolveSessionConversationRef, } from "./plugins/session-conversation.js";
function resolveProviderEntry(modelByChannel, channel) {
    const normalized = normalizeMessageChannel(channel) ?? channel.trim().toLowerCase();
    return (modelByChannel?.[normalized] ??
        modelByChannel?.[Object.keys(modelByChannel ?? {}).find((key) => {
            const normalizedKey = normalizeMessageChannel(key) ?? key.trim().toLowerCase();
            return normalizedKey === normalized;
        }) ?? ""]);
}
function buildChannelCandidates(params) {
    const normalizedChannel = normalizeMessageChannel(params.channel ?? "") ?? params.channel?.trim().toLowerCase();
    const groupId = params.groupId?.trim();
    const sessionConversation = resolveSessionConversationRef(params.parentSessionKey);
    const feishuParentOverrideFallbacks = normalizedChannel === "feishu"
        ? buildFeishuParentOverrideCandidates(sessionConversation?.rawId)
        : [];
    const parentOverrideFallbacks = (normalizedChannel
        ? getChannelPlugin(normalizedChannel)?.conversationBindings?.buildModelOverrideParentCandidates?.({
            parentConversationId: sessionConversation?.rawId,
        })
        : null) ?? [];
    const groupConversationKind = normalizeChatType(params.groupChatType ?? undefined) === "channel"
        ? "channel"
        : sessionConversation?.kind === "channel"
            ? "channel"
            : "group";
    const groupConversation = resolveSessionConversation({
        channel: normalizedChannel ?? "",
        kind: groupConversationKind,
        rawId: groupId ?? "",
    });
    const groupChannel = params.groupChannel?.trim();
    const groupSubject = params.groupSubject?.trim();
    const channelBare = groupChannel ? groupChannel.replace(/^#/, "") : undefined;
    const subjectBare = groupSubject ? groupSubject.replace(/^#/, "") : undefined;
    const channelSlug = channelBare ? normalizeChannelSlug(channelBare) : undefined;
    const subjectSlug = subjectBare ? normalizeChannelSlug(subjectBare) : undefined;
    return {
        keys: buildChannelKeyCandidates(groupId, sessionConversation?.rawId, ...(groupConversation?.parentConversationCandidates ?? []), ...(sessionConversation?.parentConversationCandidates ?? []), ...feishuParentOverrideFallbacks, ...parentOverrideFallbacks),
        parentKeys: buildChannelKeyCandidates(groupChannel, channelBare, channelSlug, groupSubject, subjectBare, subjectSlug),
    };
}
function buildFeishuParentOverrideCandidates(rawId) {
    const value = rawId?.trim();
    if (!value) {
        return [];
    }
    const topicSenderMatch = value.match(/^(.+):topic:([^:]+):sender:([^:]+)$/i);
    if (topicSenderMatch) {
        const chatId = topicSenderMatch[1]?.trim().toLowerCase();
        const topicId = topicSenderMatch[2]?.trim().toLowerCase();
        return [`${chatId}:topic:${topicId}`, chatId].filter((entry) => Boolean(entry));
    }
    const topicMatch = value.match(/^(.+):topic:([^:]+)$/i);
    if (topicMatch) {
        const chatId = topicMatch[1]?.trim().toLowerCase();
        const topicId = topicMatch[2]?.trim().toLowerCase();
        return [`${chatId}:topic:${topicId}`, chatId].filter((entry) => Boolean(entry));
    }
    const senderMatch = value.match(/^(.+):sender:([^:]+)$/i);
    if (senderMatch) {
        const chatId = senderMatch[1]?.trim().toLowerCase();
        return chatId ? [chatId] : [];
    }
    return [];
}
export function resolveChannelModelOverride(params) {
    const channel = params.channel?.trim();
    if (!channel) {
        return null;
    }
    const modelByChannel = params.cfg.channels?.modelByChannel;
    if (!modelByChannel) {
        return null;
    }
    const providerEntries = resolveProviderEntry(modelByChannel, channel);
    if (!providerEntries) {
        return null;
    }
    const { keys, parentKeys } = buildChannelCandidates(params);
    if (keys.length === 0 && parentKeys.length === 0) {
        return null;
    }
    const match = resolveChannelEntryMatchWithFallback({
        entries: providerEntries,
        keys,
        parentKeys,
        wildcardKey: "*",
        normalizeKey: (value) => value.trim().toLowerCase(),
    });
    const raw = match.entry ?? match.wildcardEntry;
    if (typeof raw !== "string") {
        return null;
    }
    const model = raw.trim();
    if (!model) {
        return null;
    }
    return {
        channel: normalizeMessageChannel(channel) ?? channel.trim().toLowerCase(),
        model,
        matchKey: match.matchKey,
        matchSource: match.matchSource,
    };
}
//# sourceMappingURL=model-overrides.js.map