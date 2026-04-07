import { getBootstrapChannelPlugin } from "../channels/plugins/bootstrap-registry.js";
function normalizeChannelId(value) {
    const normalized = value?.trim().toLowerCase();
    return normalized || undefined;
}
function findChannelMessagingAdapter(channelId) {
    const normalized = normalizeChannelId(channelId);
    if (!normalized) {
        return undefined;
    }
    return getBootstrapChannelPlugin(normalized)?.messaging;
}
export function resolveChannelInboundAttachmentRoots(params) {
    const messaging = findChannelMessagingAdapter(params.ctx.Surface ?? params.ctx.Provider);
    return messaging?.resolveInboundAttachmentRoots?.({
        cfg: params.cfg,
        accountId: params.ctx.AccountId,
    });
}
export function resolveChannelRemoteInboundAttachmentRoots(params) {
    const messaging = findChannelMessagingAdapter(params.ctx.Surface ?? params.ctx.Provider);
    return messaging?.resolveRemoteInboundAttachmentRoots?.({
        cfg: params.cfg,
        accountId: params.ctx.AccountId,
    });
}
//# sourceMappingURL=channel-inbound-roots.js.map