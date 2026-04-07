import { type QubitConfig } from "../../config/config.js";
import type { MsgContext } from "../templating.js";
import type { GetReplyOptions, ReplyPayload } from "../types.js";
export declare function getReplyFromConfig(ctx: MsgContext, opts?: GetReplyOptions, configOverride?: QubitConfig): Promise<ReplyPayload | ReplyPayload[] | undefined>;
//# sourceMappingURL=get-reply.d.ts.map