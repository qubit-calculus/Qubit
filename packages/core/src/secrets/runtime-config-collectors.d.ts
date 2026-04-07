import type { QubitConfig } from "../config/config.js";
import type { PluginOrigin } from "../plugins/types.js";
import type { ResolverContext } from "./runtime-shared.js";
export declare function collectConfigAssignments(params: {
    config: QubitConfig;
    context: ResolverContext;
    loadablePluginOrigins?: ReadonlyMap<string, PluginOrigin>;
}): void;
//# sourceMappingURL=runtime-config-collectors.d.ts.map