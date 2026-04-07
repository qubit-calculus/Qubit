import { getChannelPlugin, normalizeChannelId } from "../channels/plugins/index.js";
export function deriveInboundMessageHookContext(ctx, overrides) {
    const content = overrides?.content ??
        (typeof ctx.BodyForCommands === "string"
            ? ctx.BodyForCommands
            : typeof ctx.RawBody === "string"
                ? ctx.RawBody
                : typeof ctx.Body === "string"
                    ? ctx.Body
                    : "");
    const channelId = (ctx.OriginatingChannel ?? ctx.Surface ?? ctx.Provider ?? "").toLowerCase();
    const conversationId = ctx.OriginatingTo ?? ctx.To ?? ctx.From ?? undefined;
    const isGroup = Boolean(ctx.GroupSubject || ctx.GroupChannel);
    const mediaPaths = Array.isArray(ctx.MediaPaths)
        ? ctx.MediaPaths.filter((value) => typeof value === "string" && value.length > 0)
        : undefined;
    const mediaTypes = Array.isArray(ctx.MediaTypes)
        ? ctx.MediaTypes.filter((value) => typeof value === "string" && value.length > 0)
        : undefined;
    return {
        from: ctx.From ?? "",
        to: ctx.To,
        content,
        body: ctx.Body,
        bodyForAgent: ctx.BodyForAgent,
        transcript: ctx.Transcript,
        timestamp: typeof ctx.Timestamp === "number" && Number.isFinite(ctx.Timestamp)
            ? ctx.Timestamp
            : undefined,
        channelId,
        accountId: ctx.AccountId,
        conversationId,
        messageId: overrides?.messageId ??
            ctx.MessageSidFull ??
            ctx.MessageSid ??
            ctx.MessageSidFirst ??
            ctx.MessageSidLast,
        senderId: ctx.SenderId,
        senderName: ctx.SenderName,
        senderUsername: ctx.SenderUsername,
        senderE164: ctx.SenderE164,
        provider: ctx.Provider,
        surface: ctx.Surface,
        threadId: ctx.MessageThreadId,
        mediaPath: ctx.MediaPath ?? mediaPaths?.[0],
        mediaType: ctx.MediaType ?? mediaTypes?.[0],
        mediaPaths,
        mediaTypes,
        originatingChannel: ctx.OriginatingChannel,
        originatingTo: ctx.OriginatingTo,
        guildId: ctx.GroupSpace,
        channelName: ctx.GroupChannel,
        isGroup,
        groupId: isGroup ? conversationId : undefined,
    };
}
export function buildCanonicalSentMessageHookContext(params) {
    return {
        to: params.to,
        content: params.content,
        success: params.success,
        error: params.error,
        channelId: params.channelId,
        accountId: params.accountId,
        conversationId: params.conversationId ?? params.to,
        messageId: params.messageId,
        isGroup: params.isGroup,
        groupId: params.groupId,
    };
}
export function toPluginMessageContext(canonical) {
    return {
        channelId: canonical.channelId,
        accountId: canonical.accountId,
        conversationId: canonical.conversationId,
    };
}
function stripChannelPrefix(value, channelId) {
    if (!value) {
        return undefined;
    }
    const genericPrefixes = ["channel:", "chat:", "user:"];
    for (const prefix of genericPrefixes) {
        if (value.startsWith(prefix)) {
            return value.slice(prefix.length);
        }
    }
    const prefix = `${channelId}:`;
    return value.startsWith(prefix) ? value.slice(prefix.length) : value;
}
function resolveInboundConversation(canonical) {
    const channelId = normalizeChannelId(canonical.channelId);
    const pluginResolved = channelId
        ? getChannelPlugin(channelId)?.messaging?.resolveInboundConversation?.({
            from: canonical.from,
            to: canonical.to ?? canonical.originatingTo,
            conversationId: canonical.conversationId,
            threadId: canonical.threadId,
            isGroup: canonical.isGroup,
        })
        : null;
    if (pluginResolved) {
        return {
            conversationId: pluginResolved.conversationId?.trim() || undefined,
            parentConversationId: pluginResolved.parentConversationId?.trim() || undefined,
        };
    }
    const baseConversationId = stripChannelPrefix(canonical.to ?? canonical.originatingTo ?? canonical.conversationId, canonical.channelId);
    return { conversationId: baseConversationId };
}
export function toPluginInboundClaimContext(canonical) {
    const conversation = resolveInboundConversation(canonical);
    return {
        channelId: canonical.channelId,
        accountId: canonical.accountId,
        conversationId: conversation.conversationId,
        parentConversationId: conversation.parentConversationId,
        senderId: canonical.senderId,
        messageId: canonical.messageId,
    };
}
export function toPluginInboundClaimEvent(canonical, extras) {
    const context = toPluginInboundClaimContext(canonical);
    return {
        content: canonical.content,
        body: canonical.body,
        bodyForAgent: canonical.bodyForAgent,
        transcript: canonical.transcript,
        timestamp: canonical.timestamp,
        channel: canonical.channelId,
        accountId: canonical.accountId,
        conversationId: context.conversationId,
        parentConversationId: context.parentConversationId,
        senderId: canonical.senderId,
        senderName: canonical.senderName,
        senderUsername: canonical.senderUsername,
        threadId: canonical.threadId,
        messageId: canonical.messageId,
        isGroup: canonical.isGroup,
        commandAuthorized: extras?.commandAuthorized,
        wasMentioned: extras?.wasMentioned,
        metadata: {
            from: canonical.from,
            to: canonical.to,
            provider: canonical.provider,
            surface: canonical.surface,
            originatingChannel: canonical.originatingChannel,
            originatingTo: canonical.originatingTo,
            senderE164: canonical.senderE164,
            mediaPath: canonical.mediaPath,
            mediaType: canonical.mediaType,
            mediaPaths: canonical.mediaPaths,
            mediaTypes: canonical.mediaTypes,
            guildId: canonical.guildId,
            channelName: canonical.channelName,
            groupId: canonical.groupId,
        },
    };
}
export function toPluginMessageReceivedEvent(canonical) {
    return {
        from: canonical.from,
        content: canonical.content,
        timestamp: canonical.timestamp,
        metadata: {
            to: canonical.to,
            provider: canonical.provider,
            surface: canonical.surface,
            threadId: canonical.threadId,
            originatingChannel: canonical.originatingChannel,
            originatingTo: canonical.originatingTo,
            messageId: canonical.messageId,
            senderId: canonical.senderId,
            senderName: canonical.senderName,
            senderUsername: canonical.senderUsername,
            senderE164: canonical.senderE164,
            guildId: canonical.guildId,
            channelName: canonical.channelName,
        },
    };
}
export function toPluginMessageSentEvent(canonical) {
    return {
        to: canonical.to,
        content: canonical.content,
        success: canonical.success,
        ...(canonical.error ? { error: canonical.error } : {}),
    };
}
export function toInternalMessageReceivedContext(canonical) {
    return {
        from: canonical.from,
        content: canonical.content,
        timestamp: canonical.timestamp,
        channelId: canonical.channelId,
        accountId: canonical.accountId,
        conversationId: canonical.conversationId,
        messageId: canonical.messageId,
        metadata: {
            to: canonical.to,
            provider: canonical.provider,
            surface: canonical.surface,
            threadId: canonical.threadId,
            senderId: canonical.senderId,
            senderName: canonical.senderName,
            senderUsername: canonical.senderUsername,
            senderE164: canonical.senderE164,
            guildId: canonical.guildId,
            channelName: canonical.channelName,
        },
    };
}
export function toInternalMessageTranscribedContext(canonical, cfg) {
    const shared = toInternalInboundMessageHookContextBase(canonical);
    return {
        ...shared,
        transcript: canonical.transcript ?? "",
        cfg,
    };
}
export function toInternalMessagePreprocessedContext(canonical, cfg) {
    const shared = toInternalInboundMessageHookContextBase(canonical);
    return {
        ...shared,
        transcript: canonical.transcript,
        isGroup: canonical.isGroup,
        groupId: canonical.groupId,
        cfg,
    };
}
function toInternalInboundMessageHookContextBase(canonical) {
    return {
        from: canonical.from,
        to: canonical.to,
        body: canonical.body,
        bodyForAgent: canonical.bodyForAgent,
        timestamp: canonical.timestamp,
        channelId: canonical.channelId,
        conversationId: canonical.conversationId,
        messageId: canonical.messageId,
        senderId: canonical.senderId,
        senderName: canonical.senderName,
        senderUsername: canonical.senderUsername,
        provider: canonical.provider,
        surface: canonical.surface,
        mediaPath: canonical.mediaPath,
        mediaType: canonical.mediaType,
    };
}
export function toInternalMessageSentContext(canonical) {
    return {
        to: canonical.to,
        content: canonical.content,
        success: canonical.success,
        ...(canonical.error ? { error: canonical.error } : {}),
        channelId: canonical.channelId,
        accountId: canonical.accountId,
        conversationId: canonical.conversationId,
        messageId: canonical.messageId,
        ...(canonical.isGroup != null ? { isGroup: canonical.isGroup } : {}),
        ...(canonical.groupId ? { groupId: canonical.groupId } : {}),
    };
}
//# sourceMappingURL=message-hook-mappers.js.map