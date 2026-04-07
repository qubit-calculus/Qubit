import type { QubitConfig } from "../../config/config.js";
import type { ReplyPayload } from "../types.js";
export declare function createReplyMediaPathNormalizer(params: {
    cfg: QubitConfig;
    sessionKey?: string;
    workspaceDir: string;
}): (payload: ReplyPayload) => Promise<ReplyPayload>;
//# sourceMappingURL=reply-media-paths.d.ts.map