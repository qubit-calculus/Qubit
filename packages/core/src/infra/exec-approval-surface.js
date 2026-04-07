import { getChannelPlugin, listChannelPlugins, resolveChannelApprovalAdapter, resolveChannelApprovalCapability, } from "../channels/plugins/index.js";
import { loadConfig } from "../config/config.js";
import { INTERNAL_MESSAGE_CHANNEL, isDeliverableMessageChannel, normalizeMessageChannel, } from "../utils/message-channel.js";
function labelForChannel(channel) {
    if (channel === "tui") {
        return "terminal UI";
    }
    if (channel === INTERNAL_MESSAGE_CHANNEL) {
        return "Web UI";
    }
    return (getChannelPlugin(channel ?? "")?.meta.label ??
        (channel ? channel[0]?.toUpperCase() + channel.slice(1) : "this platform"));
}
export function resolveExecApprovalInitiatingSurfaceState(params) {
    const channel = normalizeMessageChannel(params.channel);
    const channelLabel = labelForChannel(channel);
    if (!channel || channel === INTERNAL_MESSAGE_CHANNEL || channel === "tui") {
        return { kind: "enabled", channel, channelLabel };
    }
    const cfg = params.cfg ?? loadConfig();
    const state = resolveChannelApprovalCapability(getChannelPlugin(channel))?.getActionAvailabilityState?.({
        cfg,
        accountId: params.accountId,
        action: "approve",
    });
    if (state) {
        return { ...state, channel, channelLabel };
    }
    if (isDeliverableMessageChannel(channel)) {
        return { kind: "enabled", channel, channelLabel };
    }
    return { kind: "unsupported", channel, channelLabel };
}
export function hasConfiguredExecApprovalDmRoute(cfg) {
    return listChannelPlugins().some((plugin) => resolveChannelApprovalAdapter(plugin)?.delivery?.hasConfiguredDmRoute?.({ cfg }) ?? false);
}
//# sourceMappingURL=exec-approval-surface.js.map