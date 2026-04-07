import path from "node:path";
import { resolveAgentWorkspaceDir } from "../agents/agent-scope.js";
import { resolveStateDir } from "../config/paths.js";
import { resolvePreferredQubitTmpDir } from "../infra/tmp-qubit-dir.js";
import { resolveConfigDir } from "../utils.js";
let cachedPreferredTmpDir;
function resolveCachedPreferredTmpDir() {
    if (!cachedPreferredTmpDir) {
        cachedPreferredTmpDir = resolvePreferredQubitTmpDir();
    }
    return cachedPreferredTmpDir;
}
export function buildMediaLocalRoots(stateDir, configDir, options = {}) {
    const resolvedStateDir = path.resolve(stateDir);
    const resolvedConfigDir = path.resolve(configDir);
    const preferredTmpDir = options.preferredTmpDir ?? resolveCachedPreferredTmpDir();
    return Array.from(new Set([
        preferredTmpDir,
        path.join(resolvedStateDir, "media"),
        path.join(resolvedStateDir, "workspace"),
        path.join(resolvedStateDir, "sandboxes"),
        // Upgraded installs can still resolve the active state dir to the legacy
        // ~/.clawdbot tree while new media writes already go under ~/.qubit/media.
        // Keep inbound media readable across that split without widening roots beyond
        // the managed media cache.
        path.join(resolvedConfigDir, "media"),
    ]));
}
export function getDefaultMediaLocalRoots() {
    return buildMediaLocalRoots(resolveStateDir(), resolveConfigDir());
}
export function getAgentScopedMediaLocalRoots(cfg, agentId) {
    const roots = buildMediaLocalRoots(resolveStateDir(), resolveConfigDir());
    if (!agentId?.trim()) {
        return roots;
    }
    const workspaceDir = resolveAgentWorkspaceDir(cfg, agentId);
    if (!workspaceDir) {
        return roots;
    }
    const normalizedWorkspaceDir = path.resolve(workspaceDir);
    if (!roots.includes(normalizedWorkspaceDir)) {
        roots.push(normalizedWorkspaceDir);
    }
    return roots;
}
/**
 * @deprecated Kept for plugin-sdk compatibility. Media sources no longer widen allowed roots.
 */
export function appendLocalMediaParentRoots(roots, _mediaSources) {
    return Array.from(new Set(roots.map((root) => path.resolve(root))));
}
export function getAgentScopedMediaLocalRootsForSources({ cfg, agentId, mediaSources: _mediaSources, }) {
    return getAgentScopedMediaLocalRoots(cfg, agentId);
}
//# sourceMappingURL=local-roots.js.map