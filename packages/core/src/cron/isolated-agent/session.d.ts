import type { QubitConfig } from "../../config/config.js";
import type { SessionEntry } from "../../config/sessions/types.js";
export declare function resolveCronSession(params: {
    cfg: QubitConfig;
    sessionKey: string;
    nowMs: number;
    agentId: string;
    forceNew?: boolean;
}): {
    storePath: string;
    store: Record<string, SessionEntry>;
    sessionEntry: SessionEntry;
    systemSent: boolean;
    isNewSession: boolean;
};
//# sourceMappingURL=session.d.ts.map