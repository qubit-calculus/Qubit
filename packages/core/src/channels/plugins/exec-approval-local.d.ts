import type { ReplyPayload } from "../../auto-reply/types.js";
import type { QubitConfig } from "../../config/config.js";
export declare function shouldSuppressLocalExecApprovalPrompt(params: {
    channel?: string | null;
    cfg: QubitConfig;
    accountId?: string | null;
    payload: ReplyPayload;
}): boolean;
//# sourceMappingURL=exec-approval-local.d.ts.map