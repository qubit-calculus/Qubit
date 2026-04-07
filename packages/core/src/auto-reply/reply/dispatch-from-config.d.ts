import type { QubitConfig } from "../../config/config.js";
import type { FinalizedMsgContext } from "../templating.js";
import { type GetReplyOptions } from "../types.js";
import type { ReplyDispatcher, ReplyDispatchKind } from "./reply-dispatcher.js";
export type DispatchFromConfigResult = {
    queuedFinal: boolean;
    counts: Record<ReplyDispatchKind, number>;
};
export declare function dispatchReplyFromConfig(params: {
    ctx: FinalizedMsgContext;
    cfg: QubitConfig;
    dispatcher: ReplyDispatcher;
    replyOptions?: Omit<GetReplyOptions, "onToolResult" | "onBlockReply">;
    replyResolver?: typeof import("./get-reply-from-config.runtime.js").getReplyFromConfig;
    /** Optional config override passed to getReplyFromConfig (e.g. per-sender timezone). */
    configOverride?: QubitConfig;
}): Promise<DispatchFromConfigResult>;
//# sourceMappingURL=dispatch-from-config.d.ts.map