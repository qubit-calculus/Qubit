import { normalizeProviderId } from "../agents/model-selection.js";
import { hasPotentialConfiguredChannels, listPotentialConfiguredChannelIds, } from "../channels/config-presence.js";
import { getChatChannelMeta, normalizeChatChannelId } from "../channels/registry.js";
import { loadPluginManifestRegistry, resolveManifestContractOwnerPluginId, } from "../plugins/manifest-registry.js";
import { resolveOwningPluginIdsForModelRef } from "../plugins/providers.js";
import { isRecord } from "../utils.js";
import { isChannelConfigured } from "./channel-configured.js";
import { shouldSkipPreferredPluginAutoEnable } from "./plugin-auto-enable.prefer-over.js";
import { ensurePluginAllowlisted } from "./plugins-allowlist.js";
import { isBlockedObjectKey } from "./prototype-keys.js";
const EMPTY_PLUGIN_MANIFEST_REGISTRY = {
    plugins: [],
    diagnostics: [],
};
function resolveAutoEnableProviderPluginIds(registry) {
    const entries = new Map();
    for (const plugin of registry.plugins) {
        for (const providerId of plugin.autoEnableWhenConfiguredProviders ?? []) {
            if (!entries.has(providerId)) {
                entries.set(providerId, plugin.id);
            }
        }
    }
    return Object.fromEntries(entries);
}
function collectModelRefs(cfg) {
    const refs = [];
    const pushModelRef = (value) => {
        if (typeof value === "string" && value.trim()) {
            refs.push(value.trim());
        }
    };
    const collectFromAgent = (agent) => {
        if (!agent) {
            return;
        }
        const model = agent.model;
        if (typeof model === "string") {
            pushModelRef(model);
        }
        else if (isRecord(model)) {
            pushModelRef(model.primary);
            const fallbacks = model.fallbacks;
            if (Array.isArray(fallbacks)) {
                for (const entry of fallbacks) {
                    pushModelRef(entry);
                }
            }
        }
        const models = agent.models;
        if (isRecord(models)) {
            for (const key of Object.keys(models)) {
                pushModelRef(key);
            }
        }
    };
    collectFromAgent(cfg.agents?.defaults);
    const list = cfg.agents?.list;
    if (Array.isArray(list)) {
        for (const entry of list) {
            if (isRecord(entry)) {
                collectFromAgent(entry);
            }
        }
    }
    return refs;
}
function extractProviderFromModelRef(value) {
    const trimmed = value.trim();
    const slash = trimmed.indexOf("/");
    if (slash <= 0) {
        return null;
    }
    return normalizeProviderId(trimmed.slice(0, slash));
}
function isProviderConfigured(cfg, providerId) {
    const normalized = normalizeProviderId(providerId);
    const profiles = cfg.auth?.profiles;
    if (profiles && typeof profiles === "object") {
        for (const profile of Object.values(profiles)) {
            if (!isRecord(profile)) {
                continue;
            }
            const provider = normalizeProviderId(String(profile.provider ?? ""));
            if (provider === normalized) {
                return true;
            }
        }
    }
    const providerConfig = cfg.models?.providers;
    if (providerConfig && typeof providerConfig === "object") {
        for (const key of Object.keys(providerConfig)) {
            if (normalizeProviderId(key) === normalized) {
                return true;
            }
        }
    }
    for (const ref of collectModelRefs(cfg)) {
        const provider = extractProviderFromModelRef(ref);
        if (provider && provider === normalized) {
            return true;
        }
    }
    return false;
}
function hasPluginOwnedWebSearchConfig(cfg, pluginId) {
    const pluginConfig = cfg.plugins?.entries?.[pluginId]?.config;
    return isRecord(pluginConfig) && isRecord(pluginConfig.webSearch);
}
function hasPluginOwnedWebFetchConfig(cfg, pluginId) {
    const pluginConfig = cfg.plugins?.entries?.[pluginId]?.config;
    return isRecord(pluginConfig) && isRecord(pluginConfig.webFetch);
}
function hasPluginOwnedToolConfig(cfg, pluginId) {
    if (pluginId !== "xai") {
        return false;
    }
    const pluginConfig = cfg.plugins?.entries?.xai?.config;
    const web = cfg.tools?.web;
    return Boolean(isRecord(web?.x_search) ||
        (isRecord(pluginConfig) &&
            (isRecord(pluginConfig.xSearch) || isRecord(pluginConfig.codeExecution))));
}
function resolveProviderPluginsWithOwnedWebSearch(registry) {
    return new Set(registry.plugins
        .filter((plugin) => plugin.providers.length > 0)
        .filter((plugin) => (plugin.contracts?.webSearchProviders?.length ?? 0) > 0)
        .map((plugin) => plugin.id));
}
function resolveProviderPluginsWithOwnedWebFetch(registry) {
    return new Set(registry.plugins
        .filter((plugin) => (plugin.contracts?.webFetchProviders?.length ?? 0) > 0)
        .map((plugin) => plugin.id));
}
function resolvePluginIdForConfiguredWebFetchProvider(providerId, env) {
    return resolveManifestContractOwnerPluginId({
        contract: "webFetchProviders",
        value: typeof providerId === "string" ? providerId.trim().toLowerCase() : "",
        origin: "bundled",
        env,
    });
}
function buildChannelToPluginIdMap(registry) {
    const map = new Map();
    for (const record of registry.plugins) {
        for (const channelId of record.channels) {
            if (channelId && !map.has(channelId)) {
                map.set(channelId, record.id);
            }
        }
    }
    return map;
}
function resolvePluginIdForChannel(channelId, channelToPluginId) {
    const builtInId = normalizeChatChannelId(channelId);
    if (builtInId) {
        return builtInId;
    }
    return channelToPluginId.get(channelId) ?? channelId;
}
function collectCandidateChannelIds(cfg, env) {
    return listPotentialConfiguredChannelIds(cfg, env).map((channelId) => normalizeChatChannelId(channelId) ?? channelId);
}
function hasConfiguredWebSearchPluginEntry(cfg) {
    const entries = cfg.plugins?.entries;
    return (!!entries &&
        typeof entries === "object" &&
        Object.values(entries).some((entry) => isRecord(entry) && isRecord(entry.config) && isRecord(entry.config.webSearch)));
}
function hasConfiguredWebFetchPluginEntry(cfg) {
    const entries = cfg.plugins?.entries;
    return (!!entries &&
        typeof entries === "object" &&
        Object.values(entries).some((entry) => isRecord(entry) && isRecord(entry.config) && isRecord(entry.config.webFetch)));
}
function listContainsBrowser(value) {
    return (Array.isArray(value) &&
        value.some((entry) => typeof entry === "string" && entry.trim().toLowerCase() === "browser"));
}
function toolPolicyReferencesBrowser(value) {
    return (isRecord(value) && (listContainsBrowser(value.allow) || listContainsBrowser(value.alsoAllow)));
}
function hasBrowserToolReference(cfg) {
    if (toolPolicyReferencesBrowser(cfg.tools)) {
        return true;
    }
    const agentList = cfg.agents?.list;
    return Array.isArray(agentList)
        ? agentList.some((entry) => isRecord(entry) && toolPolicyReferencesBrowser(entry.tools))
        : false;
}
function hasExplicitBrowserPluginEntry(cfg) {
    return Boolean(cfg.plugins?.entries && Object.prototype.hasOwnProperty.call(cfg.plugins.entries, "browser"));
}
function resolveBrowserAutoEnableSource(cfg) {
    if (cfg.browser?.enabled === false || cfg.plugins?.entries?.browser?.enabled === false) {
        return null;
    }
    if (Object.prototype.hasOwnProperty.call(cfg, "browser")) {
        return "browser-configured";
    }
    if (hasExplicitBrowserPluginEntry(cfg)) {
        return "browser-plugin-configured";
    }
    if (hasBrowserToolReference(cfg)) {
        return "browser-tool-referenced";
    }
    return null;
}
function configMayNeedPluginManifestRegistry(cfg) {
    const pluginEntries = cfg.plugins?.entries;
    if (pluginEntries &&
        Object.values(pluginEntries).some((entry) => isRecord(entry) && isRecord(entry.config))) {
        return true;
    }
    if (cfg.auth?.profiles && Object.keys(cfg.auth.profiles).length > 0) {
        return true;
    }
    if (cfg.models?.providers && Object.keys(cfg.models.providers).length > 0) {
        return true;
    }
    if (collectModelRefs(cfg).length > 0) {
        return true;
    }
    const configuredChannels = cfg.channels;
    if (!configuredChannels || typeof configuredChannels !== "object") {
        return false;
    }
    for (const key of Object.keys(configuredChannels)) {
        if (key === "defaults" || key === "modelByChannel") {
            continue;
        }
        if (!normalizeChatChannelId(key)) {
            return true;
        }
    }
    return false;
}
export function configMayNeedPluginAutoEnable(cfg, env) {
    if (hasPotentialConfiguredChannels(cfg, env)) {
        return true;
    }
    if (resolveBrowserAutoEnableSource(cfg)) {
        return true;
    }
    if (cfg.acp?.enabled === true || cfg.acp?.dispatch?.enabled === true) {
        return true;
    }
    if (typeof cfg.acp?.backend === "string" && cfg.acp.backend.trim().length > 0) {
        return true;
    }
    if (cfg.auth?.profiles && Object.keys(cfg.auth.profiles).length > 0) {
        return true;
    }
    if (cfg.models?.providers && Object.keys(cfg.models.providers).length > 0) {
        return true;
    }
    if (collectModelRefs(cfg).length > 0) {
        return true;
    }
    const web = cfg.tools?.web;
    return (isRecord(web?.x_search) ||
        isRecord(cfg.plugins?.entries?.xai?.config) ||
        hasConfiguredWebSearchPluginEntry(cfg) ||
        hasConfiguredWebFetchPluginEntry(cfg));
}
export function resolvePluginAutoEnableCandidateReason(candidate) {
    switch (candidate.kind) {
        case "channel-configured":
            return `${candidate.channelId} configured`;
        case "browser-configured":
            switch (candidate.source) {
                case "browser-configured":
                    return "browser configured";
                case "browser-plugin-configured":
                    return "browser plugin configured";
                case "browser-tool-referenced":
                    return "browser tool referenced";
            }
            break;
        case "provider-auth-configured":
            return `${candidate.providerId} auth configured`;
        case "provider-model-configured":
            return `${candidate.modelRef} model configured`;
        case "web-fetch-provider-selected":
            return `${candidate.providerId} web fetch provider selected`;
        case "plugin-web-search-configured":
            return `${candidate.pluginId} web search configured`;
        case "plugin-web-fetch-configured":
            return `${candidate.pluginId} web fetch configured`;
        case "plugin-tool-configured":
            return `${candidate.pluginId} tool configured`;
        case "acp-runtime-configured":
            return "ACP runtime configured";
    }
}
export function resolveConfiguredPluginAutoEnableCandidates(params) {
    const changes = [];
    const channelToPluginId = buildChannelToPluginIdMap(params.registry);
    for (const channelId of collectCandidateChannelIds(params.config, params.env)) {
        const pluginId = resolvePluginIdForChannel(channelId, channelToPluginId);
        if (isChannelConfigured(params.config, channelId, params.env)) {
            changes.push({ pluginId, kind: "channel-configured", channelId });
        }
    }
    const browserSource = resolveBrowserAutoEnableSource(params.config);
    if (browserSource) {
        changes.push({ pluginId: "browser", kind: "browser-configured", source: browserSource });
    }
    for (const [providerId, pluginId] of Object.entries(resolveAutoEnableProviderPluginIds(params.registry))) {
        if (isProviderConfigured(params.config, providerId)) {
            changes.push({ pluginId, kind: "provider-auth-configured", providerId });
        }
    }
    for (const modelRef of collectModelRefs(params.config)) {
        const owningPluginIds = resolveOwningPluginIdsForModelRef({
            model: modelRef,
            config: params.config,
            env: params.env,
            manifestRegistry: params.registry,
        });
        if (owningPluginIds?.length === 1) {
            changes.push({
                pluginId: owningPluginIds[0],
                kind: "provider-model-configured",
                modelRef,
            });
        }
    }
    const webFetchProvider = typeof params.config.tools?.web?.fetch?.provider === "string"
        ? params.config.tools.web.fetch.provider
        : undefined;
    const webFetchPluginId = resolvePluginIdForConfiguredWebFetchProvider(webFetchProvider, params.env);
    if (webFetchPluginId) {
        changes.push({
            pluginId: webFetchPluginId,
            kind: "web-fetch-provider-selected",
            providerId: String(webFetchProvider).trim().toLowerCase(),
        });
    }
    for (const pluginId of resolveProviderPluginsWithOwnedWebSearch(params.registry)) {
        if (hasPluginOwnedWebSearchConfig(params.config, pluginId)) {
            changes.push({ pluginId, kind: "plugin-web-search-configured" });
        }
        if (hasPluginOwnedToolConfig(params.config, pluginId)) {
            changes.push({ pluginId, kind: "plugin-tool-configured" });
        }
    }
    for (const pluginId of resolveProviderPluginsWithOwnedWebFetch(params.registry)) {
        if (hasPluginOwnedWebFetchConfig(params.config, pluginId)) {
            changes.push({ pluginId, kind: "plugin-web-fetch-configured" });
        }
    }
    const backendRaw = typeof params.config.acp?.backend === "string"
        ? params.config.acp.backend.trim().toLowerCase()
        : "";
    const acpConfigured = params.config.acp?.enabled === true ||
        params.config.acp?.dispatch?.enabled === true ||
        backendRaw === "acpx";
    if (acpConfigured && (!backendRaw || backendRaw === "acpx")) {
        changes.push({ pluginId: "acpx", kind: "acp-runtime-configured" });
    }
    return changes;
}
function isPluginExplicitlyDisabled(cfg, pluginId) {
    const builtInChannelId = normalizeChatChannelId(pluginId);
    if (builtInChannelId) {
        const channels = cfg.channels;
        const channelConfig = channels?.[builtInChannelId];
        if (channelConfig &&
            typeof channelConfig === "object" &&
            !Array.isArray(channelConfig) &&
            channelConfig.enabled === false) {
            return true;
        }
    }
    return cfg.plugins?.entries?.[pluginId]?.enabled === false;
}
function isPluginDenied(cfg, pluginId) {
    const deny = cfg.plugins?.deny;
    return Array.isArray(deny) && deny.includes(pluginId);
}
function isBuiltInChannelAlreadyEnabled(cfg, channelId) {
    const channels = cfg.channels;
    const channelConfig = channels?.[channelId];
    return (!!channelConfig &&
        typeof channelConfig === "object" &&
        !Array.isArray(channelConfig) &&
        channelConfig.enabled === true);
}
function registerPluginEntry(cfg, pluginId) {
    const builtInChannelId = normalizeChatChannelId(pluginId);
    if (builtInChannelId) {
        const channels = cfg.channels;
        const existing = channels?.[builtInChannelId];
        const existingRecord = existing && typeof existing === "object" && !Array.isArray(existing)
            ? existing
            : {};
        return {
            ...cfg,
            channels: {
                ...cfg.channels,
                [builtInChannelId]: {
                    ...existingRecord,
                    enabled: true,
                },
            },
        };
    }
    return {
        ...cfg,
        plugins: {
            ...cfg.plugins,
            entries: {
                ...cfg.plugins?.entries,
                [pluginId]: {
                    ...cfg.plugins?.entries?.[pluginId],
                    enabled: true,
                },
            },
        },
    };
}
function formatAutoEnableChange(entry) {
    let reason = resolvePluginAutoEnableCandidateReason(entry).trim();
    const channelId = normalizeChatChannelId(entry.pluginId);
    if (channelId) {
        const label = getChatChannelMeta(channelId).label;
        reason = reason.replace(new RegExp(`^${channelId}\\b`, "i"), label);
    }
    return `${reason}, enabled automatically.`;
}
export function resolvePluginAutoEnableManifestRegistry(params) {
    return (params.manifestRegistry ??
        (configMayNeedPluginManifestRegistry(params.config)
            ? loadPluginManifestRegistry({ config: params.config, env: params.env })
            : EMPTY_PLUGIN_MANIFEST_REGISTRY));
}
export function materializePluginAutoEnableCandidatesInternal(params) {
    let next = params.config ?? {};
    const changes = [];
    const autoEnabledReasons = new Map();
    if (next.plugins?.enabled === false) {
        return { config: next, changes, autoEnabledReasons: {} };
    }
    for (const entry of params.candidates) {
        const builtInChannelId = normalizeChatChannelId(entry.pluginId);
        if (isPluginDenied(next, entry.pluginId) || isPluginExplicitlyDisabled(next, entry.pluginId)) {
            continue;
        }
        if (shouldSkipPreferredPluginAutoEnable({
            config: next,
            entry,
            configured: params.candidates,
            env: params.env,
            registry: params.manifestRegistry,
            isPluginDenied,
            isPluginExplicitlyDisabled,
        })) {
            continue;
        }
        const allow = next.plugins?.allow;
        const allowMissing = builtInChannelId == null && Array.isArray(allow) && !allow.includes(entry.pluginId);
        const alreadyEnabled = builtInChannelId != null
            ? isBuiltInChannelAlreadyEnabled(next, builtInChannelId)
            : next.plugins?.entries?.[entry.pluginId]?.enabled === true;
        if (alreadyEnabled && !allowMissing) {
            continue;
        }
        next = registerPluginEntry(next, entry.pluginId);
        if (!builtInChannelId) {
            next = ensurePluginAllowlisted(next, entry.pluginId);
        }
        const reason = resolvePluginAutoEnableCandidateReason(entry);
        autoEnabledReasons.set(entry.pluginId, [
            ...(autoEnabledReasons.get(entry.pluginId) ?? []),
            reason,
        ]);
        changes.push(formatAutoEnableChange(entry));
    }
    const autoEnabledReasonRecord = Object.create(null);
    for (const [pluginId, reasons] of autoEnabledReasons) {
        if (!isBlockedObjectKey(pluginId)) {
            autoEnabledReasonRecord[pluginId] = [...reasons];
        }
    }
    return { config: next, changes, autoEnabledReasons: autoEnabledReasonRecord };
}
//# sourceMappingURL=plugin-auto-enable.shared.js.map