import type { PluginManifestRegistry } from "../plugins/manifest-registry.js";
import type { QubitConfig } from "./config.js";
import { type PluginAutoEnableCandidate } from "./plugin-auto-enable.shared.js";
export declare function detectPluginAutoEnableCandidates(params: {
    config?: QubitConfig;
    env?: NodeJS.ProcessEnv;
    manifestRegistry?: PluginManifestRegistry;
}): PluginAutoEnableCandidate[];
//# sourceMappingURL=plugin-auto-enable.detect.d.ts.map