import type { QubitConfig } from "../config/config.js";
import { resolveAgentIdFromSessionKey } from "../routing/session-key.js";
export { resolveAgentIdFromSessionKey };
type AgentEntry = NonNullable<NonNullable<QubitConfig["agents"]>["list"]>[number];
type ResolvedAgentConfig = {
    name?: string;
    workspace?: string;
    agentDir?: string;
    model?: AgentEntry["model"];
    thinkingDefault?: AgentEntry["thinkingDefault"];
    reasoningDefault?: AgentEntry["reasoningDefault"];
    fastModeDefault?: AgentEntry["fastModeDefault"];
    skills?: AgentEntry["skills"];
    memorySearch?: AgentEntry["memorySearch"];
    humanDelay?: AgentEntry["humanDelay"];
    heartbeat?: AgentEntry["heartbeat"];
    identity?: AgentEntry["identity"];
    groupChat?: AgentEntry["groupChat"];
    subagents?: AgentEntry["subagents"];
    sandbox?: AgentEntry["sandbox"];
    tools?: AgentEntry["tools"];
};
export declare function listAgentEntries(cfg: QubitConfig): AgentEntry[];
export declare function listAgentIds(cfg: QubitConfig): string[];
export declare function resolveDefaultAgentId(cfg: QubitConfig): string;
export declare function resolveSessionAgentIds(params: {
    sessionKey?: string;
    config?: QubitConfig;
    agentId?: string;
}): {
    defaultAgentId: string;
    sessionAgentId: string;
};
export declare function resolveSessionAgentId(params: {
    sessionKey?: string;
    config?: QubitConfig;
}): string;
export declare function resolveAgentConfig(cfg: QubitConfig, agentId: string): ResolvedAgentConfig | undefined;
export declare function resolveAgentSkillsFilter(cfg: QubitConfig, agentId: string): string[] | undefined;
export declare function resolveAgentExplicitModelPrimary(cfg: QubitConfig, agentId: string): string | undefined;
export declare function resolveAgentEffectiveModelPrimary(cfg: QubitConfig, agentId: string): string | undefined;
export declare function resolveAgentModelPrimary(cfg: QubitConfig, agentId: string): string | undefined;
export declare function resolveAgentModelFallbacksOverride(cfg: QubitConfig, agentId: string): string[] | undefined;
export declare function resolveFallbackAgentId(params: {
    agentId?: string | null;
    sessionKey?: string | null;
}): string;
export declare function resolveRunModelFallbacksOverride(params: {
    cfg: QubitConfig | undefined;
    agentId?: string | null;
    sessionKey?: string | null;
}): string[] | undefined;
export declare function hasConfiguredModelFallbacks(params: {
    cfg: QubitConfig | undefined;
    agentId?: string | null;
    sessionKey?: string | null;
}): boolean;
export declare function resolveEffectiveModelFallbacks(params: {
    cfg: QubitConfig;
    agentId: string;
    hasSessionModelOverride: boolean;
}): string[] | undefined;
export declare function resolveAgentWorkspaceDir(cfg: QubitConfig, agentId: string): string;
export declare function resolveAgentIdsByWorkspacePath(cfg: QubitConfig, workspacePath: string): string[];
export declare function resolveAgentIdByWorkspacePath(cfg: QubitConfig, workspacePath: string): string | undefined;
export declare function resolveAgentDir(cfg: QubitConfig, agentId: string, env?: NodeJS.ProcessEnv): string;
//# sourceMappingURL=agent-scope.d.ts.map