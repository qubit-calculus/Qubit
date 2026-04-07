import { type QubitConfig } from "../../config/config.js";
import { callGateway } from "../../gateway/call.js";
import type { AnyAgentTool } from "./common.js";
type GatewayCaller = typeof callGateway;
export declare function createSessionsHistoryTool(opts?: {
    agentSessionKey?: string;
    sandboxed?: boolean;
    config?: QubitConfig;
    callGateway?: GatewayCaller;
}): AnyAgentTool;
export {};
//# sourceMappingURL=sessions-history-tool.d.ts.map