export const DEFAULT_PLUGIN_DISCOVERY_CACHE_MS = 1000;
export const DEFAULT_PLUGIN_MANIFEST_CACHE_MS = 1000;
export function shouldUsePluginSnapshotCache(env) {
    if (env.qubit_DISABLE_PLUGIN_DISCOVERY_CACHE?.trim()) {
        return false;
    }
    if (env.qubit_DISABLE_PLUGIN_MANIFEST_CACHE?.trim()) {
        return false;
    }
    const discoveryCacheMs = env.qubit_PLUGIN_DISCOVERY_CACHE_MS?.trim();
    if (discoveryCacheMs === "0") {
        return false;
    }
    const manifestCacheMs = env.qubit_PLUGIN_MANIFEST_CACHE_MS?.trim();
    if (manifestCacheMs === "0") {
        return false;
    }
    return true;
}
export function resolvePluginCacheMs(rawValue, defaultMs) {
    const raw = rawValue?.trim();
    if (raw === "" || raw === "0") {
        return 0;
    }
    if (!raw) {
        return defaultMs;
    }
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) {
        return defaultMs;
    }
    return Math.max(0, parsed);
}
export function resolvePluginSnapshotCacheTtlMs(env) {
    const discoveryCacheMs = resolvePluginCacheMs(env.qubit_PLUGIN_DISCOVERY_CACHE_MS, DEFAULT_PLUGIN_DISCOVERY_CACHE_MS);
    const manifestCacheMs = resolvePluginCacheMs(env.qubit_PLUGIN_MANIFEST_CACHE_MS, DEFAULT_PLUGIN_MANIFEST_CACHE_MS);
    return Math.min(discoveryCacheMs, manifestCacheMs);
}
export function buildPluginSnapshotCacheEnvKey(env) {
    return {
        qubit_BUNDLED_PLUGINS_DIR: env.qubit_BUNDLED_PLUGINS_DIR ?? "",
        qubit_DISABLE_PLUGIN_DISCOVERY_CACHE: env.qubit_DISABLE_PLUGIN_DISCOVERY_CACHE ?? "",
        qubit_DISABLE_PLUGIN_MANIFEST_CACHE: env.qubit_DISABLE_PLUGIN_MANIFEST_CACHE ?? "",
        qubit_PLUGIN_DISCOVERY_CACHE_MS: env.qubit_PLUGIN_DISCOVERY_CACHE_MS ?? "",
        qubit_PLUGIN_MANIFEST_CACHE_MS: env.qubit_PLUGIN_MANIFEST_CACHE_MS ?? "",
        qubit_HOME: env.qubit_HOME ?? "",
        qubit_STATE_DIR: env.qubit_STATE_DIR ?? "",
        qubit_CONFIG_PATH: env.qubit_CONFIG_PATH ?? "",
        HOME: env.HOME ?? "",
        USERPROFILE: env.USERPROFILE ?? "",
        VITEST: env.VITEST ?? "",
    };
}
//# sourceMappingURL=cache-controls.js.map