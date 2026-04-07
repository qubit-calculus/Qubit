import type { QubitConfig } from "../config/config.js";
export declare function resolveDiagnosticFlags(cfg?: QubitConfig, env?: NodeJS.ProcessEnv): string[];
export declare function matchesDiagnosticFlag(flag: string, enabledFlags: string[]): boolean;
export declare function isDiagnosticFlagEnabled(flag: string, cfg?: QubitConfig, env?: NodeJS.ProcessEnv): boolean;
//# sourceMappingURL=diagnostic-flags.d.ts.map