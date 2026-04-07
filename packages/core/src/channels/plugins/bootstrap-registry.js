import { listBundledChannelPlugins, listBundledChannelSetupPlugins } from "./bundled.js";
let cachedBootstrapPlugins = null;
function mergePluginSection(runtimeValue, setupValue) {
    if (runtimeValue &&
        setupValue &&
        typeof runtimeValue === "object" &&
        typeof setupValue === "object") {
        return {
            ...runtimeValue,
            ...setupValue,
        };
    }
    return setupValue ?? runtimeValue;
}
function mergeBootstrapPlugin(runtimePlugin, setupPlugin) {
    return {
        ...runtimePlugin,
        ...setupPlugin,
        meta: mergePluginSection(runtimePlugin.meta, setupPlugin.meta),
        capabilities: mergePluginSection(runtimePlugin.capabilities, setupPlugin.capabilities),
        commands: mergePluginSection(runtimePlugin.commands, setupPlugin.commands),
        doctor: mergePluginSection(runtimePlugin.doctor, setupPlugin.doctor),
        reload: mergePluginSection(runtimePlugin.reload, setupPlugin.reload),
        config: mergePluginSection(runtimePlugin.config, setupPlugin.config),
        setup: mergePluginSection(runtimePlugin.setup, setupPlugin.setup),
        messaging: mergePluginSection(runtimePlugin.messaging, setupPlugin.messaging),
        actions: mergePluginSection(runtimePlugin.actions, setupPlugin.actions),
        secrets: mergePluginSection(runtimePlugin.secrets, setupPlugin.secrets),
    };
}
function buildBootstrapPlugins() {
    const byId = new Map();
    for (const plugin of listBundledChannelPlugins()) {
        byId.set(plugin.id, plugin);
    }
    for (const plugin of listBundledChannelSetupPlugins()) {
        const runtimePlugin = byId.get(plugin.id);
        byId.set(plugin.id, runtimePlugin ? mergeBootstrapPlugin(runtimePlugin, plugin) : plugin);
    }
    const sorted = [...byId.values()].toSorted((left, right) => left.id.localeCompare(right.id));
    return { sorted, byId };
}
function getBootstrapPlugins() {
    cachedBootstrapPlugins ??= buildBootstrapPlugins();
    return cachedBootstrapPlugins;
}
export function listBootstrapChannelPlugins() {
    return getBootstrapPlugins().sorted;
}
export function getBootstrapChannelPlugin(id) {
    const resolvedId = String(id).trim();
    if (!resolvedId) {
        return undefined;
    }
    return getBootstrapPlugins().byId.get(resolvedId);
}
export function clearBootstrapChannelPluginCache() {
    cachedBootstrapPlugins = null;
}
//# sourceMappingURL=bootstrap-registry.js.map