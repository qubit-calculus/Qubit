import { getChannelPlugin, resolveChannelApprovalCapability } from "../channels/plugins/index.js";
import { normalizeMessageChannel } from "../utils/message-channel.js";
export function resolveApprovalCommandAuthorization(params) {
    const channel = normalizeMessageChannel(params.channel);
    if (!channel) {
        return { authorized: true, explicit: false };
    }
    const approvalCapability = resolveChannelApprovalCapability(getChannelPlugin(channel));
    const resolved = approvalCapability?.authorizeActorAction?.({
        cfg: params.cfg,
        accountId: params.accountId,
        senderId: params.senderId,
        action: "approve",
        approvalKind: params.kind,
    });
    if (!resolved) {
        return { authorized: true, explicit: false };
    }
    const availability = approvalCapability?.getActionAvailabilityState?.({
        cfg: params.cfg,
        accountId: params.accountId,
        action: "approve",
    });
    return {
        authorized: resolved.authorized,
        reason: resolved.reason,
        explicit: resolved.authorized ? availability?.kind !== "disabled" : true,
    };
}
//# sourceMappingURL=channel-approval-auth.js.map