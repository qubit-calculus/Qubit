import type { AgentTool } from "@mariozechner/pi-agent-core";
export type ProcessToolDefaults = {
    cleanupMs?: number;
    hasCronTool?: boolean;
    scopeKey?: string;
};
export declare function describeProcessTool(params?: {
    hasCronTool?: boolean;
}): string;
export declare function createProcessTool(defaults?: ProcessToolDefaults): AgentTool<any, unknown>;
export declare const processTool: AgentTool<any, unknown>;
//# sourceMappingURL=bash-tools.process.d.ts.map