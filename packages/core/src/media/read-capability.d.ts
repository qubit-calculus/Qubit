import type { QubitConfig } from "../config/config.js";
import type { OutboundMediaAccess, OutboundMediaReadFile } from "./load-options.js";
export declare function createAgentScopedHostMediaReadFile(params: {
    cfg: QubitConfig;
    agentId?: string;
    workspaceDir?: string;
}): OutboundMediaReadFile | undefined;
export declare function resolveAgentScopedOutboundMediaAccess(params: {
    cfg: QubitConfig;
    agentId?: string;
    mediaSources?: readonly string[];
    workspaceDir?: string;
    mediaAccess?: OutboundMediaAccess;
    mediaReadFile?: OutboundMediaReadFile;
}): OutboundMediaAccess;
//# sourceMappingURL=read-capability.d.ts.map