import type { QubitConfig } from "../config/config.js";
import type { AgentDefaultsConfig } from "../config/types.agent-defaults.js";
type HeartbeatConfig = AgentDefaultsConfig["heartbeat"];
export type HeartbeatSummary = {
    enabled: boolean;
    every: string;
    everyMs: number | null;
    prompt: string;
    target: string;
    model?: string;
    ackMaxChars: number;
};
export declare function isHeartbeatEnabledForAgent(cfg: QubitConfig, agentId?: string): boolean;
export declare function resolveHeartbeatIntervalMs(cfg: QubitConfig, overrideEvery?: string, heartbeat?: HeartbeatConfig): number | null;
export declare function resolveHeartbeatSummaryForAgent(cfg: QubitConfig, agentId?: string): HeartbeatSummary;
export {};
//# sourceMappingURL=heartbeat-summary.d.ts.map