import { getActivePluginChannelRegistry } from "../../plugins/runtime.js";
export function resolveCommandSurfaceChannel(params) {
    const channel = params.ctx.OriginatingChannel ??
        params.command.channel ??
        params.ctx.Surface ??
        params.ctx.Provider;
    return String(channel ?? "")
        .trim()
        .toLowerCase();
}
export function resolveChannelAccountId(params) {
    const accountId = typeof params.ctx.AccountId === "string" ? params.ctx.AccountId.trim() : "";
    if (accountId) {
        return accountId;
    }
    const channel = resolveCommandSurfaceChannel(params);
    const plugin = getActivePluginChannelRegistry()?.channels.find((entry) => entry.plugin.id === channel)?.plugin;
    const configuredDefault = plugin?.config.defaultAccountId?.(params.cfg)?.trim();
    return configuredDefault || "default";
}
//# sourceMappingURL=channel-context.js.map