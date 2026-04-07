import type { QubitConfig } from "../config/config.js";
export declare function resolveAgentTimeoutSeconds(cfg?: QubitConfig): number;
export declare function resolveAgentTimeoutMs(opts: {
    cfg?: QubitConfig;
    overrideMs?: number | null;
    overrideSeconds?: number | null;
    minMs?: number;
}): number;
//# sourceMappingURL=timeout.d.ts.map