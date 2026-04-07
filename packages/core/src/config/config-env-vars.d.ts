import type { QubitConfig } from "./types.js";
export declare function collectConfigRuntimeEnvVars(cfg?: QubitConfig): Record<string, string>;
export declare function collectConfigServiceEnvVars(cfg?: QubitConfig): Record<string, string>;
/** @deprecated Use `collectConfigRuntimeEnvVars` or `collectConfigServiceEnvVars`. */
export declare function collectConfigEnvVars(cfg?: QubitConfig): Record<string, string>;
export declare function createConfigRuntimeEnv(cfg: QubitConfig, baseEnv?: NodeJS.ProcessEnv): NodeJS.ProcessEnv;
export declare function applyConfigEnvVars(cfg: QubitConfig, env?: NodeJS.ProcessEnv): void;
//# sourceMappingURL=config-env-vars.d.ts.map