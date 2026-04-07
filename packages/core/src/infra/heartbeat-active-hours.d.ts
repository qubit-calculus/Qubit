import type { QubitConfig } from "../config/config.js";
import type { AgentDefaultsConfig } from "../config/types.agent-defaults.js";
type HeartbeatConfig = AgentDefaultsConfig["heartbeat"];
export declare function isWithinActiveHours(cfg: QubitConfig, heartbeat?: HeartbeatConfig, nowMs?: number): boolean;
export {};
//# sourceMappingURL=heartbeat-active-hours.d.ts.map