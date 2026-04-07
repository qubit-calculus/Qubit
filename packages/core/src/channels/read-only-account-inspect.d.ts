import type { QubitConfig } from "../config/config.js";
import type { ChannelId } from "./plugins/types.js";
export type ReadOnlyInspectedAccount = Record<string, unknown>;
export declare function inspectReadOnlyChannelAccount(params: {
    channelId: ChannelId;
    cfg: QubitConfig;
    accountId?: string | null;
}): Promise<ReadOnlyInspectedAccount | null>;
//# sourceMappingURL=read-only-account-inspect.d.ts.map