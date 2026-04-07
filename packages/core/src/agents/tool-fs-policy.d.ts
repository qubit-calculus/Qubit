import type { QubitConfig } from "../config/config.js";
export type ToolFsPolicy = {
    workspaceOnly: boolean;
};
export declare function createToolFsPolicy(params: {
    workspaceOnly?: boolean;
}): ToolFsPolicy;
export declare function resolveToolFsConfig(params: {
    cfg?: QubitConfig;
    agentId?: string;
}): {
    workspaceOnly?: boolean;
};
export declare function resolveEffectiveToolFsWorkspaceOnly(params: {
    cfg?: QubitConfig;
    agentId?: string;
}): boolean;
export declare function resolveEffectiveToolFsRootExpansionAllowed(params: {
    cfg?: QubitConfig;
    agentId?: string;
}): boolean;
//# sourceMappingURL=tool-fs-policy.d.ts.map