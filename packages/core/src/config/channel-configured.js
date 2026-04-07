import { hasMeaningfulChannelConfig } from "../channels/config-presence.js";
import { getBootstrapChannelPlugin } from "../channels/plugins/bootstrap-registry.js";
import { isRecord } from "../utils.js";
function resolveChannelConfig(cfg, channelId) {
    const channels = cfg.channels;
    const entry = channels?.[channelId];
    return isRecord(entry) ? entry : null;
}
function isGenericChannelConfigured(cfg, channelId) {
    const entry = resolveChannelConfig(cfg, channelId);
    return hasMeaningfulChannelConfig(entry);
}
export function isChannelConfigured(cfg, channelId, env = process.env) {
    const plugin = getBootstrapChannelPlugin(channelId);
    const pluginConfigured = plugin?.config?.hasConfiguredState?.({ cfg, env });
    if (pluginConfigured) {
        return true;
    }
    const pluginPersistedAuthState = plugin?.config?.hasPersistedAuthState?.({ cfg, env });
    if (pluginPersistedAuthState) {
        return true;
    }
    return isGenericChannelConfigured(cfg, channelId);
}
//# sourceMappingURL=channel-configured.js.map