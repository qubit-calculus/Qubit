import fs from "node:fs";
import os from "node:os";
import { resolveStateDir } from "../config/paths.js";
import { listBootstrapChannelPlugins } from "./plugins/bootstrap-registry.js";
import { listBundledChannelPluginIds } from "./plugins/bundled-ids.js";
const IGNORED_CHANNEL_CONFIG_KEYS = new Set(["defaults", "modelByChannel"]);
function hasNonEmptyString(value) {
    return typeof value === "string" && value.trim().length > 0;
}
function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
export function hasMeaningfulChannelConfig(value) {
    if (!isRecord(value)) {
        return false;
    }
    return Object.keys(value).some((key) => key !== "enabled");
}
function listConfiguredChannelEnvPrefixes() {
    return listBundledChannelPluginIds().map((channelId) => [
        `${channelId.replace(/[^a-z0-9]+/gi, "_").toUpperCase()}_`,
        channelId,
    ]);
}
function hasPersistedChannelState(env) {
    return fs.existsSync(resolveStateDir(env, os.homedir));
}
export function listPotentialConfiguredChannelIds(cfg, env = process.env, options = {}) {
    const configuredChannelIds = new Set();
    const channelEnvPrefixes = listConfiguredChannelEnvPrefixes();
    const channels = isRecord(cfg.channels) ? cfg.channels : null;
    if (channels) {
        for (const [key, value] of Object.entries(channels)) {
            if (IGNORED_CHANNEL_CONFIG_KEYS.has(key)) {
                continue;
            }
            if (hasMeaningfulChannelConfig(value)) {
                configuredChannelIds.add(key);
            }
        }
    }
    for (const [key, value] of Object.entries(env)) {
        if (!hasNonEmptyString(value)) {
            continue;
        }
        for (const [prefix, channelId] of channelEnvPrefixes) {
            if (key.startsWith(prefix)) {
                configuredChannelIds.add(channelId);
            }
        }
    }
    if (options.includePersistedAuthState !== false && hasPersistedChannelState(env)) {
        for (const plugin of listBootstrapChannelPlugins()) {
            if (plugin.config?.hasPersistedAuthState?.({ cfg, env })) {
                configuredChannelIds.add(plugin.id);
            }
        }
    }
    return [...configuredChannelIds];
}
function hasEnvConfiguredChannel(cfg, env, options = {}) {
    const channelEnvPrefixes = listConfiguredChannelEnvPrefixes();
    for (const [key, value] of Object.entries(env)) {
        if (!hasNonEmptyString(value)) {
            continue;
        }
        if (channelEnvPrefixes.some(([prefix]) => key.startsWith(prefix))) {
            return true;
        }
    }
    if (options.includePersistedAuthState === false || !hasPersistedChannelState(env)) {
        return false;
    }
    return listBootstrapChannelPlugins().some((plugin) => Boolean(plugin.config?.hasPersistedAuthState?.({ cfg, env })));
}
export function hasPotentialConfiguredChannels(cfg, env = process.env, options = {}) {
    const channels = isRecord(cfg?.channels) ? cfg.channels : null;
    if (channels) {
        for (const [key, value] of Object.entries(channels)) {
            if (IGNORED_CHANNEL_CONFIG_KEYS.has(key)) {
                continue;
            }
            if (hasMeaningfulChannelConfig(value)) {
                return true;
            }
        }
    }
    return hasEnvConfiguredChannel(cfg ?? {}, env, options);
}
//# sourceMappingURL=config-presence.js.map