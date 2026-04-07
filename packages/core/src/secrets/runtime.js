import { resolveQubitAgentDir } from "../agents/agent-paths.js";
import { listAgentIds, resolveAgentDir, resolveAgentWorkspaceDir, resolveDefaultAgentId, } from "../agents/agent-scope.js";
import { clearRuntimeAuthProfileStoreSnapshots, loadAuthProfileStoreForSecretsRuntime, replaceRuntimeAuthProfileStoreSnapshots, } from "../agents/auth-profiles.js";
import { clearRuntimeConfigSnapshot, setRuntimeConfigSnapshotRefreshHandler, setRuntimeConfigSnapshot, } from "../config/config.js";
import { migrateLegacyConfig } from "../config/legacy-migrate.js";
import { migrateLegacyXSearchConfig } from "../config/legacy-x-search.js";
import { loadPluginManifestRegistry } from "../plugins/manifest-registry.js";
import { resolveUserPath } from "../utils.js";
import { collectCommandSecretAssignmentsFromSnapshot, } from "./command-config.js";
import { resolveSecretRefValues } from "./resolve.js";
import { collectAuthStoreAssignments } from "./runtime-auth-collectors.js";
import { collectConfigAssignments } from "./runtime-config-collectors.js";
import { applyResolvedAssignments, createResolverContext, } from "./runtime-shared.js";
import { resolveRuntimeWebTools } from "./runtime-web-tools.js";
const RUNTIME_PATH_ENV_KEYS = [
    "HOME",
    "USERPROFILE",
    "HOMEDRIVE",
    "HOMEPATH",
    "QUBIT_HOME",
    "QUBIT_STATE_DIR",
    "QUBIT_CONFIG_PATH",
    "QUBIT_AGENT_DIR",
    "PI_CODING_AGENT_DIR",
    "QUBIT_TEST_FAST",
];
let activeSnapshot = null;
let activeRefreshContext = null;
const preparedSnapshotRefreshContext = new WeakMap();
function cloneSnapshot(snapshot) {
    return {
        sourceConfig: structuredClone(snapshot.sourceConfig),
        config: structuredClone(snapshot.config),
        authStores: snapshot.authStores.map((entry) => ({
            agentDir: entry.agentDir,
            store: structuredClone(entry.store),
        })),
        warnings: snapshot.warnings.map((warning) => ({ ...warning })),
        webTools: structuredClone(snapshot.webTools),
    };
}
function cloneRefreshContext(context) {
    return {
        env: { ...context.env },
        explicitAgentDirs: context.explicitAgentDirs ? [...context.explicitAgentDirs] : null,
        loadAuthStore: context.loadAuthStore,
        loadablePluginOrigins: new Map(context.loadablePluginOrigins),
    };
}
function clearActiveSecretsRuntimeState() {
    activeSnapshot = null;
    activeRefreshContext = null;
    setRuntimeConfigSnapshotRefreshHandler(null);
    clearRuntimeConfigSnapshot();
    clearRuntimeAuthProfileStoreSnapshots();
}
function collectCandidateAgentDirs(config, env = process.env) {
    const dirs = new Set();
    dirs.add(resolveUserPath(resolveQubitAgentDir(env), env));
    for (const agentId of listAgentIds(config)) {
        dirs.add(resolveUserPath(resolveAgentDir(config, agentId, env), env));
    }
    return [...dirs];
}
function resolveRefreshAgentDirs(config, context) {
    const configDerived = collectCandidateAgentDirs(config, context.env);
    if (!context.explicitAgentDirs || context.explicitAgentDirs.length === 0) {
        return configDerived;
    }
    return [...new Set([...context.explicitAgentDirs, ...configDerived])];
}
function resolveLoadablePluginOrigins(params) {
    const workspaceDir = resolveAgentWorkspaceDir(params.config, resolveDefaultAgentId(params.config));
    const manifestRegistry = loadPluginManifestRegistry({
        config: params.config,
        workspaceDir,
        cache: true,
        env: params.env,
    });
    return new Map(manifestRegistry.plugins.map((record) => [record.id, record.origin]));
}
function mergeSecretsRuntimeEnv(env) {
    const merged = { ...(env ?? process.env) };
    for (const key of RUNTIME_PATH_ENV_KEYS) {
        if (merged[key] !== undefined) {
            continue;
        }
        const processValue = process.env[key];
        if (processValue !== undefined) {
            merged[key] = processValue;
        }
    }
    return merged;
}
export async function prepareSecretsRuntimeSnapshot(params) {
    const runtimeEnv = mergeSecretsRuntimeEnv(params.env);
    const migrated = migrateLegacyConfig(params.config);
    const migratedConfig = migrated.config ?? migrateLegacyXSearchConfig(params.config).config;
    const sourceConfig = structuredClone(migratedConfig);
    const resolvedConfig = structuredClone(migratedConfig);
    const loadablePluginOrigins = params.loadablePluginOrigins ??
        resolveLoadablePluginOrigins({ config: sourceConfig, env: runtimeEnv });
    const context = createResolverContext({
        sourceConfig,
        env: runtimeEnv,
    });
    collectConfigAssignments({
        config: resolvedConfig,
        context,
        loadablePluginOrigins,
    });
    const includeAuthStoreRefs = params.includeAuthStoreRefs ?? true;
    const authStores = [];
    const loadAuthStore = params.loadAuthStore ?? loadAuthProfileStoreForSecretsRuntime;
    const candidateDirs = params.agentDirs?.length
        ? [...new Set(params.agentDirs.map((entry) => resolveUserPath(entry, runtimeEnv)))]
        : collectCandidateAgentDirs(resolvedConfig, runtimeEnv);
    if (includeAuthStoreRefs) {
        for (const agentDir of candidateDirs) {
            const store = structuredClone(loadAuthStore(agentDir));
            collectAuthStoreAssignments({
                store,
                context,
                agentDir,
            });
            authStores.push({ agentDir, store });
        }
    }
    if (context.assignments.length > 0) {
        const refs = context.assignments.map((assignment) => assignment.ref);
        const resolved = await resolveSecretRefValues(refs, {
            config: sourceConfig,
            env: context.env,
            cache: context.cache,
        });
        applyResolvedAssignments({
            assignments: context.assignments,
            resolved,
        });
    }
    const snapshot = {
        sourceConfig,
        config: resolvedConfig,
        authStores,
        warnings: context.warnings,
        webTools: await resolveRuntimeWebTools({
            sourceConfig,
            resolvedConfig,
            context,
        }),
    };
    preparedSnapshotRefreshContext.set(snapshot, {
        env: runtimeEnv,
        explicitAgentDirs: params.agentDirs?.length ? [...candidateDirs] : null,
        loadAuthStore,
        loadablePluginOrigins,
    });
    return snapshot;
}
export function activateSecretsRuntimeSnapshot(snapshot) {
    const next = cloneSnapshot(snapshot);
    const refreshContext = preparedSnapshotRefreshContext.get(snapshot) ??
        activeRefreshContext ??
        {
            env: { ...process.env },
            explicitAgentDirs: null,
            loadAuthStore: loadAuthProfileStoreForSecretsRuntime,
            loadablePluginOrigins: resolveLoadablePluginOrigins({
                config: next.sourceConfig,
                env: process.env,
            }),
        };
    setRuntimeConfigSnapshot(next.config, next.sourceConfig);
    replaceRuntimeAuthProfileStoreSnapshots(next.authStores);
    activeSnapshot = next;
    activeRefreshContext = cloneRefreshContext(refreshContext);
    setRuntimeConfigSnapshotRefreshHandler({
        refresh: async ({ sourceConfig }) => {
            if (!activeSnapshot || !activeRefreshContext) {
                return false;
            }
            const refreshed = await prepareSecretsRuntimeSnapshot({
                config: sourceConfig,
                env: activeRefreshContext.env,
                agentDirs: resolveRefreshAgentDirs(sourceConfig, activeRefreshContext),
                loadAuthStore: activeRefreshContext.loadAuthStore,
                loadablePluginOrigins: activeRefreshContext.loadablePluginOrigins,
            });
            activateSecretsRuntimeSnapshot(refreshed);
            return true;
        },
    });
}
export function getActiveSecretsRuntimeSnapshot() {
    if (!activeSnapshot) {
        return null;
    }
    const snapshot = cloneSnapshot(activeSnapshot);
    if (activeRefreshContext) {
        preparedSnapshotRefreshContext.set(snapshot, cloneRefreshContext(activeRefreshContext));
    }
    return snapshot;
}
export function getActiveRuntimeWebToolsMetadata() {
    if (!activeSnapshot) {
        return null;
    }
    return structuredClone(activeSnapshot.webTools);
}
export function resolveCommandSecretsFromActiveRuntimeSnapshot(params) {
    if (!activeSnapshot) {
        throw new Error("Secrets runtime snapshot is not active.");
    }
    if (params.targetIds.size === 0) {
        return { assignments: [], diagnostics: [], inactiveRefPaths: [] };
    }
    const inactiveRefPaths = [
        ...new Set(activeSnapshot.warnings
            .filter((warning) => warning.code === "SECRETS_REF_IGNORED_INACTIVE_SURFACE")
            .map((warning) => warning.path)),
    ];
    const resolved = collectCommandSecretAssignmentsFromSnapshot({
        sourceConfig: activeSnapshot.sourceConfig,
        resolvedConfig: activeSnapshot.config,
        commandName: params.commandName,
        targetIds: params.targetIds,
        inactiveRefPaths: new Set(inactiveRefPaths),
    });
    return {
        assignments: resolved.assignments,
        diagnostics: resolved.diagnostics,
        inactiveRefPaths,
    };
}
export function clearSecretsRuntimeSnapshot() {
    clearActiveSecretsRuntimeState();
}
//# sourceMappingURL=runtime.js.map