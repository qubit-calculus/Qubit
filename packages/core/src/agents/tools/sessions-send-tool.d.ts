import type { QubitConfig } from "../../config/config.js";
import { callGateway } from "../../gateway/call.js";
import { type GatewayMessageChannel } from "../../utils/message-channel.js";
import type { AnyAgentTool } from "./common.js";
type GatewayCaller = typeof callGateway;
export declare function createSessionsSendTool(opts?: {
    agentSessionKey?: string;
    agentChannel?: GatewayMessageChannel;
    sandboxed?: boolean;
    config?: QubitConfig;
    callGateway?: GatewayCaller;
}): AnyAgentTool;
export {};
//# sourceMappingURL=sessions-send-tool.d.ts.map