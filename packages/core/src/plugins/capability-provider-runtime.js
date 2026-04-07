import { withBundledPluginEnablementCompat, withBundledPluginVitestCompat, } from "./bundled-compat.js";
import { resolveRuntimePluginRegistry } from "./loader.js";
import { loadPluginManifestRegistry } from "./manifest-registry.js";
const CAPABILITY_CONTRACT_KEY = {
    speechProviders: "speechProviders",
    realtimeTranscriptionProviders: "realtimeTranscriptionProviders",
    realtimeVoiceProviders: "realtimeVoiceProviders",
    mediaUnderstandingProviders: "mediaUnderstandingProviders",
    imageGenerationProviders: "imageGenerationProviders",
    videoGenerationProviders: "videoGenerationProviders",
};
function resolveBundledCapabilityCompatPluginIds(params) {
    const contractKey = CAPABILITY_CONTRACT_KEY[params.key];
    return loadPluginManifestRegistry({
        config: params.cfg,
        env: process.env,
    })
        .plugins.filter((plugin) => plugin.origin === "bundled" && (plugin.contracts?.[contractKey]?.length ?? 0) > 0)
        .map((plugin) => plugin.id)
        .toSorted((left, right) => left.localeCompare(right));
}
function resolveCapabilityProviderConfig(params) {
    const pluginIds = resolveBundledCapabilityCompatPluginIds(params);
    const enablementCompat = withBundledPluginEnablementCompat({
        config: params.cfg,
        pluginIds,
    });
    return withBundledPluginVitestCompat({
        config: enablementCompat,
        pluginIds,
        env: process.env,
    });
}
export function resolvePluginCapabilityProviders(params) {
    const activeRegistry = resolveRuntimePluginRegistry();
    const activeProviders = activeRegistry?.[params.key] ?? [];
    if (activeProviders.length > 0) {
        return activeProviders.map((entry) => entry.provider);
    }
    const compatConfig = resolveCapabilityProviderConfig({ key: params.key, cfg: params.cfg });
    const loadOptions = compatConfig === undefined ? undefined : { config: compatConfig };
    const registry = resolveRuntimePluginRegistry(loadOptions);
    return (registry?.[params.key] ?? []).map((entry) => entry.provider);
}
//# sourceMappingURL=capability-provider-runtime.js.map