import type { QubitConfig } from "../config/config.js";
import type { AgentRouteBinding } from "../config/types.agents.js";
export declare function listBindings(cfg: QubitConfig): AgentRouteBinding[];
export declare function listBoundAccountIds(cfg: QubitConfig, channelId: string): string[];
export declare function resolveDefaultAgentBoundAccountId(cfg: QubitConfig, channelId: string): string | null;
export declare function buildChannelAccountBindings(cfg: QubitConfig): Map<string, Map<string, string[]>>;
export declare function resolvePreferredAccountId(params: {
    accountIds: string[];
    defaultAccountId: string;
    boundAccounts: string[];
}): string;
//# sourceMappingURL=bindings.d.ts.map