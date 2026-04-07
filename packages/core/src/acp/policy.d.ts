import type { QubitConfig } from "../config/config.js";
import { AcpRuntimeError } from "./runtime/errors.js";
export type AcpDispatchPolicyState = "enabled" | "acp_disabled" | "dispatch_disabled";
export declare function isAcpEnabledByPolicy(cfg: QubitConfig): boolean;
export declare function resolveAcpDispatchPolicyState(cfg: QubitConfig): AcpDispatchPolicyState;
export declare function isAcpDispatchEnabledByPolicy(cfg: QubitConfig): boolean;
export declare function resolveAcpDispatchPolicyMessage(cfg: QubitConfig): string | null;
export declare function resolveAcpDispatchPolicyError(cfg: QubitConfig): AcpRuntimeError | null;
export declare function isAcpAgentAllowedByPolicy(cfg: QubitConfig, agentId: string): boolean;
export declare function resolveAcpAgentPolicyError(cfg: QubitConfig, agentId: string): AcpRuntimeError | null;
//# sourceMappingURL=policy.d.ts.map