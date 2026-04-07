import { normalizeChatChannelId } from "../channels/ids.js";
import { defaultSlotIdForKey, hasKind } from "./slots.js";
const identityNormalizePluginId = (id) => id.trim();
const normalizeList = (value, normalizePluginId) => {
    if (!Array.isArray(value)) {
        return [];
    }
    return value
        .map((entry) => (typeof entry === "string" ? normalizePluginId(entry) : ""))
        .filter(Boolean);
};
const normalizeSlotValue = (value) => {
    if (typeof value !== "string") {
        return undefined;
    }
    const trimmed = value.trim();
    if (!trimmed) {
        return undefined;
    }
    if (trimmed.toLowerCase() === "none") {
        return null;
    }
    return trimmed;
};
const normalizePluginEntries = (entries, normalizePluginId) => {
    if (!entries || typeof entries !== "object" || Array.isArray(entries)) {
        return {};
    }
    const normalized = {};
    for (const [key, value] of Object.entries(entries)) {
        const normalizedKey = normalizePluginId(key);
        if (!normalizedKey) {
            continue;
        }
        if (!value || typeof value !== "object" || Array.isArray(value)) {
            normalized[normalizedKey] = {};
            continue;
        }
        const entry = value;
        const hooksRaw = entry.hooks;
        const hooks = hooksRaw && typeof hooksRaw === "object" && !Array.isArray(hooksRaw)
            ? {
                allowPromptInjection: hooksRaw
                    .allowPromptInjection,
            }
            : undefined;
        const normalizedHooks = hooks && typeof hooks.allowPromptInjection === "boolean"
            ? {
                allowPromptInjection: hooks.allowPromptInjection,
            }
            : undefined;
        const subagentRaw = entry.subagent;
        const subagent = subagentRaw && typeof subagentRaw === "object" && !Array.isArray(subagentRaw)
            ? {
                allowModelOverride: subagentRaw
                    .allowModelOverride,
                hasAllowedModelsConfig: Array.isArray(subagentRaw.allowedModels),
                allowedModels: Array.isArray(subagentRaw.allowedModels)
                    ? subagentRaw.allowedModels
                        .map((model) => (typeof model === "string" ? model.trim() : ""))
                        .filter(Boolean)
                    : undefined,
            }
            : undefined;
        const normalizedSubagent = subagent &&
            (typeof subagent.allowModelOverride === "boolean" ||
                subagent.hasAllowedModelsConfig ||
                (Array.isArray(subagent.allowedModels) && subagent.allowedModels.length > 0))
            ? {
                ...(typeof subagent.allowModelOverride === "boolean"
                    ? { allowModelOverride: subagent.allowModelOverride }
                    : {}),
                ...(subagent.hasAllowedModelsConfig ? { hasAllowedModelsConfig: true } : {}),
                ...(Array.isArray(subagent.allowedModels) && subagent.allowedModels.length > 0
                    ? { allowedModels: subagent.allowedModels }
                    : {}),
            }
            : undefined;
        normalized[normalizedKey] = {
            ...normalized[normalizedKey],
            enabled: typeof entry.enabled === "boolean" ? entry.enabled : normalized[normalizedKey]?.enabled,
            hooks: normalizedHooks ?? normalized[normalizedKey]?.hooks,
            subagent: normalizedSubagent ?? normalized[normalizedKey]?.subagent,
            config: "config" in entry ? entry.config : normalized[normalizedKey]?.config,
        };
    }
    return normalized;
};
export function normalizePluginsConfigWithResolver(config, normalizePluginId = identityNormalizePluginId) {
    const memorySlot = normalizeSlotValue(config?.slots?.memory);
    return {
        enabled: config?.enabled !== false,
        allow: normalizeList(config?.allow, normalizePluginId),
        deny: normalizeList(config?.deny, normalizePluginId),
        loadPaths: normalizeList(config?.load?.paths, identityNormalizePluginId),
        slots: {
            memory: memorySlot === undefined ? defaultSlotIdForKey("memory") : memorySlot,
        },
        entries: normalizePluginEntries(config?.entries, normalizePluginId),
    };
}
function resolveExplicitPluginSelection(params) {
    if (params.config.entries[params.id]?.enabled === true) {
        return { explicitlyEnabled: true, reason: "enabled in config" };
    }
    if (params.origin === "bundled" &&
        isBundledChannelEnabledByChannelConfig(params.rootConfig, params.id)) {
        return { explicitlyEnabled: true, reason: "channel enabled in config" };
    }
    if (params.config.slots.memory === params.id) {
        return { explicitlyEnabled: true, reason: "selected memory slot" };
    }
    if (params.origin !== "bundled" && params.config.allow.includes(params.id)) {
        return { explicitlyEnabled: true, reason: "selected in allowlist" };
    }
    return { explicitlyEnabled: false };
}
export function resolvePluginActivationState(params) {
    const explicitSelection = resolveExplicitPluginSelection({
        id: params.id,
        origin: params.origin,
        config: params.sourceConfig ?? params.config,
        rootConfig: params.sourceRootConfig ?? params.rootConfig,
    });
    if (!params.config.enabled) {
        return {
            enabled: false,
            activated: false,
            explicitlyEnabled: explicitSelection.explicitlyEnabled,
            source: "disabled",
            reason: "plugins disabled",
        };
    }
    if (params.config.deny.includes(params.id)) {
        return {
            enabled: false,
            activated: false,
            explicitlyEnabled: explicitSelection.explicitlyEnabled,
            source: "disabled",
            reason: "blocked by denylist",
        };
    }
    const entry = params.config.entries[params.id];
    if (entry?.enabled === false) {
        return {
            enabled: false,
            activated: false,
            explicitlyEnabled: explicitSelection.explicitlyEnabled,
            source: "disabled",
            reason: "disabled in config",
        };
    }
    const explicitlyAllowed = params.config.allow.includes(params.id);
    if (params.origin === "workspace" && !explicitlyAllowed && entry?.enabled !== true) {
        return {
            enabled: false,
            activated: false,
            explicitlyEnabled: explicitSelection.explicitlyEnabled,
            source: "disabled",
            reason: "workspace plugin (disabled by default)",
        };
    }
    if (params.config.slots.memory === params.id) {
        return {
            enabled: true,
            activated: true,
            explicitlyEnabled: true,
            source: "explicit",
            reason: "selected memory slot",
        };
    }
    if (params.config.allow.length > 0 && !explicitlyAllowed) {
        return {
            enabled: false,
            activated: false,
            explicitlyEnabled: explicitSelection.explicitlyEnabled,
            source: "disabled",
            reason: "not in allowlist",
        };
    }
    if (explicitSelection.explicitlyEnabled) {
        return {
            enabled: true,
            activated: true,
            explicitlyEnabled: true,
            source: "explicit",
            reason: explicitSelection.reason,
        };
    }
    if (params.autoEnabledReason) {
        return {
            enabled: true,
            activated: true,
            explicitlyEnabled: false,
            source: "auto",
            reason: params.autoEnabledReason,
        };
    }
    if (entry?.enabled === true) {
        return {
            enabled: true,
            activated: true,
            explicitlyEnabled: false,
            source: "auto",
            reason: "enabled by effective config",
        };
    }
    if (params.origin === "bundled" &&
        isBundledChannelEnabledByChannelConfig(params.rootConfig, params.id)) {
        return {
            enabled: true,
            activated: true,
            explicitlyEnabled: false,
            source: "auto",
            reason: "channel configured",
        };
    }
    if (params.origin === "bundled" && params.enabledByDefault === true) {
        return {
            enabled: true,
            activated: true,
            explicitlyEnabled: false,
            source: "default",
            reason: "bundled default enablement",
        };
    }
    if (params.origin === "bundled") {
        return {
            enabled: false,
            activated: false,
            explicitlyEnabled: false,
            source: "disabled",
            reason: "bundled (disabled by default)",
        };
    }
    return {
        enabled: true,
        activated: true,
        explicitlyEnabled: explicitSelection.explicitlyEnabled,
        source: "default",
    };
}
export function hasExplicitPluginConfig(plugins) {
    if (!plugins) {
        return false;
    }
    if (typeof plugins.enabled === "boolean") {
        return true;
    }
    if (Array.isArray(plugins.allow) && plugins.allow.length > 0) {
        return true;
    }
    if (Array.isArray(plugins.deny) && plugins.deny.length > 0) {
        return true;
    }
    if (plugins.load?.paths && Array.isArray(plugins.load.paths) && plugins.load.paths.length > 0) {
        return true;
    }
    if (plugins.slots && Object.keys(plugins.slots).length > 0) {
        return true;
    }
    if (plugins.entries && Object.keys(plugins.entries).length > 0) {
        return true;
    }
    return false;
}
export function resolveEnableState(id, origin, config, enabledByDefault) {
    const state = resolvePluginActivationState({
        id,
        origin,
        config,
        enabledByDefault,
    });
    return state.enabled ? { enabled: true } : { enabled: false, reason: state.reason };
}
export function isBundledChannelEnabledByChannelConfig(cfg, pluginId) {
    if (!cfg) {
        return false;
    }
    const channelId = normalizeChatChannelId(pluginId);
    if (!channelId) {
        return false;
    }
    const channels = cfg.channels;
    const entry = channels?.[channelId];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        return false;
    }
    return entry.enabled === true;
}
export function resolveEffectiveEnableState(params) {
    const state = resolveEffectivePluginActivationState(params);
    return state.enabled ? { enabled: true } : { enabled: false, reason: state.reason };
}
export function resolveEffectivePluginActivationState(params) {
    return resolvePluginActivationState(params);
}
export function resolveMemorySlotDecision(params) {
    if (!hasKind(params.kind, "memory")) {
        return { enabled: true };
    }
    // A dual-kind plugin (e.g. ["memory", "context-engine"]) that lost the
    // memory slot must stay enabled so its other slot role can still load.
    const isMultiKind = Array.isArray(params.kind) && params.kind.length > 1;
    if (params.slot === null) {
        return isMultiKind ? { enabled: true } : { enabled: false, reason: "memory slot disabled" };
    }
    if (typeof params.slot === "string") {
        if (params.slot === params.id) {
            return { enabled: true, selected: true };
        }
        return isMultiKind
            ? { enabled: true }
            : { enabled: false, reason: `memory slot set to "${params.slot}"` };
    }
    if (params.selectedId && params.selectedId !== params.id) {
        return isMultiKind
            ? { enabled: true }
            : { enabled: false, reason: `memory slot already filled by "${params.selectedId}"` };
    }
    return { enabled: true, selected: true };
}
//# sourceMappingURL=config-policy.js.map