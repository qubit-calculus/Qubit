import { authorizeConfigWrite } from "../../channels/plugins/config-writes.js";
import type { ChannelId } from "../../channels/plugins/types.js";
import type { QubitConfig } from "../../config/config.js";
export declare function resolveConfigWriteDeniedText(params: {
    cfg: QubitConfig;
    channel?: string | null;
    channelId: ChannelId | null;
    accountId?: string;
    gatewayClientScopes?: string[];
    target: Parameters<typeof authorizeConfigWrite>[0]["target"];
}): string | null;
//# sourceMappingURL=config-write-authorization.d.ts.map