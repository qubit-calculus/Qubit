import type { QubitConfig } from "../config/config.js";
type BuildMediaLocalRootsOptions = {
    preferredTmpDir?: string;
};
export declare function buildMediaLocalRoots(stateDir: string, configDir: string, options?: BuildMediaLocalRootsOptions): string[];
export declare function getDefaultMediaLocalRoots(): readonly string[];
export declare function getAgentScopedMediaLocalRoots(cfg: QubitConfig, agentId?: string): readonly string[];
/**
 * @deprecated Kept for plugin-sdk compatibility. Media sources no longer widen allowed roots.
 */
export declare function appendLocalMediaParentRoots(roots: readonly string[], _mediaSources?: readonly string[]): string[];
export declare function getAgentScopedMediaLocalRootsForSources({ cfg, agentId, mediaSources: _mediaSources, }: {
    cfg: QubitConfig;
    agentId?: string;
    mediaSources?: readonly string[];
}): readonly string[];
export {};
//# sourceMappingURL=local-roots.d.ts.map