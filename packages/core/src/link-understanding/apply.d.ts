import type { MsgContext } from "../auto-reply/templating.js";
import type { QubitConfig } from "../config/config.js";
export type ApplyLinkUnderstandingResult = {
    outputs: string[];
    urls: string[];
};
export declare function applyLinkUnderstanding(params: {
    ctx: MsgContext;
    cfg: QubitConfig;
}): Promise<ApplyLinkUnderstandingResult>;
//# sourceMappingURL=apply.d.ts.map