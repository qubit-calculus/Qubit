import { loadChannelOutboundAdapter } from "../../channels/plugins/outbound/load.js";
import { loadConfig } from "../../config/config.js";
export function createChannelOutboundRuntimeSend(params) {
    return {
        sendMessage: async (to, text, opts = {}) => {
            const outbound = await loadChannelOutboundAdapter(params.channelId);
            if (!outbound?.sendText) {
                throw new Error(params.unavailableMessage);
            }
            return await outbound.sendText({
                cfg: opts.cfg ?? loadConfig(),
                to,
                text,
                mediaUrl: opts.mediaUrl,
                mediaLocalRoots: opts.mediaLocalRoots,
                accountId: opts.accountId,
                threadId: opts.messageThreadId,
                replyToId: opts.replyToMessageId == null
                    ? undefined
                    : String(opts.replyToMessageId).trim() || undefined,
                silent: opts.silent,
                forceDocument: opts.forceDocument,
                gifPlayback: opts.gifPlayback,
                gatewayClientScopes: opts.gatewayClientScopes,
            });
        },
    };
}
//# sourceMappingURL=channel-outbound-send.js.map