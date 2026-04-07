import type { ChannelId } from "../channels/plugins/types.js";
import type { QubitConfig } from "../config/config.js";
import type { MsgContext } from "./templating.js";
export type CommandAuthorization = {
    providerId?: ChannelId;
    ownerList: string[];
    senderId?: string;
    senderIsOwner: boolean;
    isAuthorizedSender: boolean;
    from?: string;
    to?: string;
};
export declare function resolveCommandAuthorization(params: {
    ctx: MsgContext;
    cfg: QubitConfig;
    commandAuthorized: boolean;
}): CommandAuthorization;
//# sourceMappingURL=command-auth.d.ts.map