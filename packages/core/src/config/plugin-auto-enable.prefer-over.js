import fs from "node:fs";
import path from "node:path";
import { getChatChannelMeta, normalizeChatChannelId } from "../channels/registry.js";
import { isRecord, resolveConfigDir, resolveUserPath } from "../utils.js";
const ENV_CATALOG_PATHS = ["QUBIT_PLUGIN_CATALOG_PATHS", "QUBIT_MPM_CATALOG_PATHS"];
function splitEnvPaths(value) {
    const trimmed = value.trim();
    if (!trimmed) {
        return [];
    }
    return trimmed
        .split(/[;,]/g)
        .flatMap((chunk) => chunk.split(path.delimiter))
        .map((entry) => entry.trim())
        .filter(Boolean);
}
function resolveExternalCatalogPaths(env) {
    for (const key of ENV_CATALOG_PATHS) {
        const raw = env[key];
        if (raw && raw.trim()) {
            return splitEnvPaths(raw);
        }
    }
    const configDir = resolveConfigDir(env);
    return [
        path.join(configDir, "mpm", "plugins.json"),
        path.join(configDir, "mpm", "catalog.json"),
        path.join(configDir, "plugins", "catalog.json"),
    ];
}
function parseExternalCatalogChannelEntries(raw) {
    const list = (() => {
        if (Array.isArray(raw)) {
            return raw;
        }
        if (!isRecord(raw)) {
            return [];
        }
        const entries = raw.entries ?? raw.packages ?? raw.plugins;
        return Array.isArray(entries) ? entries : [];
    })();
    const channels = [];
    for (const entry of list) {
        if (!isRecord(entry) || !isRecord(entry.qubit) || !isRecord(entry.qubit.channel)) {
            continue;
        }
        const channel = entry.qubit.channel;
        const id = typeof channel.id === "string" ? channel.id.trim() : "";
        if (!id) {
            continue;
        }
        const preferOver = Array.isArray(channel.preferOver)
            ? channel.preferOver.filter((value) => typeof value === "string")
            : [];
        channels.push({ id, preferOver });
    }
    return channels;
}
function resolveExternalCatalogPreferOver(channelId, env) {
    for (const rawPath of resolveExternalCatalogPaths(env)) {
        const resolved = resolveUserPath(rawPath, env);
        if (!fs.existsSync(resolved)) {
            continue;
        }
        try {
            const payload = JSON.parse(fs.readFileSync(resolved, "utf-8"));
            const channel = parseExternalCatalogChannelEntries(payload).find((entry) => entry.id === channelId);
            if (channel) {
                return channel.preferOver;
            }
        }
        catch {
            // Ignore invalid catalog files.
        }
    }
    return [];
}
function resolvePreferredOverIds(pluginId, env, registry) {
    const normalized = normalizeChatChannelId(pluginId);
    if (normalized) {
        return [...(getChatChannelMeta(normalized).preferOver ?? [])];
    }
    const installedPlugin = registry.plugins.find((record) => record.id === pluginId);
    const manifestChannelPreferOver = installedPlugin?.channelConfigs?.[pluginId]?.preferOver;
    if (manifestChannelPreferOver?.length) {
        return [...manifestChannelPreferOver];
    }
    const installedChannelMeta = installedPlugin?.channelCatalogMeta;
    if (installedChannelMeta?.preferOver?.length) {
        return [...installedChannelMeta.preferOver];
    }
    return resolveExternalCatalogPreferOver(pluginId, env);
}
export function shouldSkipPreferredPluginAutoEnable(params) {
    for (const other of params.configured) {
        if (other.pluginId === params.entry.pluginId) {
            continue;
        }
        if (params.isPluginDenied(params.config, other.pluginId) ||
            params.isPluginExplicitlyDisabled(params.config, other.pluginId)) {
            continue;
        }
        if (resolvePreferredOverIds(other.pluginId, params.env, params.registry).includes(params.entry.pluginId)) {
            return true;
        }
    }
    return false;
}
//# sourceMappingURL=plugin-auto-enable.prefer-over.js.map