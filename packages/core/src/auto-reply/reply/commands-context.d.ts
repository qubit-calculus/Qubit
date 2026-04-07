import type { QubitConfig } from "../../config/config.js";
import type { MsgContext } from "../templating.js";
import type { CommandContext } from "./commands-types.js";
export declare function buildCommandContext(params: {
    ctx: MsgContext;
    cfg: QubitConfig;
    agentId?: string;
    sessionKey?: string;
    isGroup: boolean;
    triggerBodyNormalized: string;
    commandAuthorized: boolean;
}): CommandContext;
//# sourceMappingURL=commands-context.d.ts.map