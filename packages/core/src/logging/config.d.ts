import type { QubitConfig } from "../config/config.js";
type LoggingConfig = QubitConfig["logging"];
export declare function shouldSkipMutatingLoggingConfigRead(argv?: string[]): boolean;
export declare function readLoggingConfig(): LoggingConfig | undefined;
export {};
//# sourceMappingURL=config.d.ts.map