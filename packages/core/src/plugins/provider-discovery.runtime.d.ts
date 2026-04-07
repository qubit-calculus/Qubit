import type { qubitConfig } from "../config/config.js";
import type { ProviderPlugin } from "./types.js";
export declare function resolvePluginDiscoveryProvidersRuntime(params: {
    config?: qubitConfig;
    workspaceDir?: string;
    env?: NodeJS.ProcessEnv;
    onlyPluginIds?: string[];
}): ProviderPlugin[];
//# sourceMappingURL=provider-discovery.runtime.d.ts.map