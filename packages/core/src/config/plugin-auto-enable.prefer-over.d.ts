import type { PluginManifestRegistry } from "../plugins/manifest-registry.js";
import type { QubitConfig } from "./config.js";
import type { PluginAutoEnableCandidate } from "./plugin-auto-enable.shared.js";
export declare function shouldSkipPreferredPluginAutoEnable(params: {
    config: QubitConfig;
    entry: PluginAutoEnableCandidate;
    configured: readonly PluginAutoEnableCandidate[];
    env: NodeJS.ProcessEnv;
    registry: PluginManifestRegistry;
    isPluginDenied: (config: QubitConfig, pluginId: string) => boolean;
    isPluginExplicitlyDisabled: (config: QubitConfig, pluginId: string) => boolean;
}): boolean;
//# sourceMappingURL=plugin-auto-enable.prefer-over.d.ts.map