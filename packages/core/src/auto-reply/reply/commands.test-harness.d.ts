import type { QubitConfig } from "../../config/config.js";
import type { MsgContext } from "../templating.js";
import type { HandleCommandsParams } from "./commands-types.js";
export declare function buildCommandTestParams(commandBody: string, cfg: QubitConfig, ctxOverrides?: Partial<MsgContext>, options?: {
    workspaceDir?: string;
}): HandleCommandsParams;
//# sourceMappingURL=commands.test-harness.d.ts.map