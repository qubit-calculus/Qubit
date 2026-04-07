import type { MsgContext } from "../auto-reply/templating.js";
import type { QubitConfig } from "../config/config.js";
export type LinkUnderstandingResult = {
    urls: string[];
    outputs: string[];
};
export declare function runLinkUnderstanding(params: {
    cfg: QubitConfig;
    ctx: MsgContext;
    message?: string;
}): Promise<LinkUnderstandingResult>;
//# sourceMappingURL=runner.d.ts.map