import type { QubitConfig } from "../config/config.js";
type SessionDepthEntry = {
    sessionId?: unknown;
    spawnDepth?: unknown;
    spawnedBy?: unknown;
};
export declare function getSubagentDepthFromSessionStore(sessionKey: string | undefined | null, opts?: {
    cfg?: QubitConfig;
    store?: Record<string, SessionDepthEntry>;
}): number;
export {};
//# sourceMappingURL=subagent-depth.d.ts.map