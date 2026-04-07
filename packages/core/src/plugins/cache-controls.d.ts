export declare const DEFAULT_PLUGIN_DISCOVERY_CACHE_MS = 1000;
export declare const DEFAULT_PLUGIN_MANIFEST_CACHE_MS = 1000;
export declare function shouldUsePluginSnapshotCache(env: NodeJS.ProcessEnv): boolean;
export declare function resolvePluginCacheMs(rawValue: string | undefined, defaultMs: number): number;
export declare function resolvePluginSnapshotCacheTtlMs(env: NodeJS.ProcessEnv): number;
export declare function buildPluginSnapshotCacheEnvKey(env: NodeJS.ProcessEnv): {
    qubit_BUNDLED_PLUGINS_DIR: string;
    qubit_DISABLE_PLUGIN_DISCOVERY_CACHE: string;
    qubit_DISABLE_PLUGIN_MANIFEST_CACHE: string;
    qubit_PLUGIN_DISCOVERY_CACHE_MS: string;
    qubit_PLUGIN_MANIFEST_CACHE_MS: string;
    qubit_HOME: string;
    qubit_STATE_DIR: string;
    qubit_CONFIG_PATH: string;
    HOME: string;
    USERPROFILE: string;
    VITEST: string;
};
//# sourceMappingURL=cache-controls.d.ts.map