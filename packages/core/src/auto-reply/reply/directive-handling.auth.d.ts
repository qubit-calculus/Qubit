import type { QubitConfig } from "../../config/config.js";
export type ModelAuthDetailMode = "compact" | "verbose";
export declare const resolveAuthLabel: (provider: string, cfg: QubitConfig, modelsPath: string, agentDir?: string, mode?: ModelAuthDetailMode) => Promise<{
    label: string;
    source: string;
}>;
export declare const formatAuthLabel: (auth: {
    label: string;
    source: string;
}) => string;
export { resolveProfileOverride } from "./directive-handling.auth-profile.js";
//# sourceMappingURL=directive-handling.auth.d.ts.map