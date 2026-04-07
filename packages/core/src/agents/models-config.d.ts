import { type QubitConfig } from "../config/config.js";
export { resetModelsJsonReadyCacheForTest } from "./models-config-state.js";
export declare function ensureQubitModelsJson(config?: QubitConfig, agentDirOverride?: string): Promise<{
    agentDir: string;
    wrote: boolean;
}>;
//# sourceMappingURL=models-config.d.ts.map