import type { QubitConfig, ResolvedSourceConfig, RuntimeConfig } from "./types.js";
export type ConfigMaterializationMode = "load" | "missing" | "snapshot";
export declare function asResolvedSourceConfig(config: QubitConfig): ResolvedSourceConfig;
export declare function asRuntimeConfig(config: QubitConfig): RuntimeConfig;
export declare function materializeRuntimeConfig(config: QubitConfig, mode: ConfigMaterializationMode): RuntimeConfig;
//# sourceMappingURL=materialize.d.ts.map