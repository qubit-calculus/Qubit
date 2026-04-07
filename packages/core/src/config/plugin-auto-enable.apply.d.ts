import type { PluginManifestRegistry } from "../plugins/manifest-registry.js";
import type { QubitConfig } from "./config.js";
import { type PluginAutoEnableCandidate, type PluginAutoEnableResult } from "./plugin-auto-enable.shared.js";
export declare function materializePluginAutoEnableCandidates(params: {
    config?: QubitConfig;
    candidates: readonly PluginAutoEnableCandidate[];
    env?: NodeJS.ProcessEnv;
    manifestRegistry?: PluginManifestRegistry;
}): PluginAutoEnableResult;
export declare function applyPluginAutoEnable(params: {
    config?: QubitConfig;
    env?: NodeJS.ProcessEnv;
    manifestRegistry?: PluginManifestRegistry;
}): PluginAutoEnableResult;
//# sourceMappingURL=plugin-auto-enable.apply.d.ts.map