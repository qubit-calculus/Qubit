import type { QubitConfig } from "../config/config.js";
export type ModelsJsonPlan = {
    action: "skip";
} | {
    action: "noop";
} | {
    action: "write";
    contents: string;
};
export declare function planQubitModelsJson(params: {
    cfg: QubitConfig;
    sourceConfigForSecrets?: QubitConfig;
    agentDir: string;
    env: NodeJS.ProcessEnv;
    existingRaw: string;
    existingParsed: unknown;
}): Promise<ModelsJsonPlan>;
//# sourceMappingURL=models-config.plan.d.ts.map