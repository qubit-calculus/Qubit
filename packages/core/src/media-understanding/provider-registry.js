import { resolvePluginCapabilityProviders } from "../plugins/capability-provider-runtime.js";
import { describeImageWithModel, describeImagesWithModel } from "./image-runtime.js";
import { normalizeMediaProviderId } from "./provider-id.js";
function mergeProviderIntoRegistry(registry, provider) {
    const normalizedKey = normalizeMediaProviderId(provider.id);
    const existing = registry.get(normalizedKey);
    const merged = existing
        ? {
            ...existing,
            ...provider,
            capabilities: provider.capabilities ?? existing.capabilities,
            defaultModels: provider.defaultModels ?? existing.defaultModels,
            autoPriority: provider.autoPriority ?? existing.autoPriority,
            nativeDocumentInputs: provider.nativeDocumentInputs ?? existing.nativeDocumentInputs,
        }
        : provider;
    registry.set(normalizedKey, merged);
}
export { normalizeMediaProviderId } from "./provider-id.js";
export function buildMediaUnderstandingRegistry(overrides, cfg) {
    const registry = new Map();
    for (const provider of resolvePluginCapabilityProviders({
        key: "mediaUnderstandingProviders",
        cfg,
    })) {
        mergeProviderIntoRegistry(registry, provider);
    }
    // Auto-register media-understanding for config providers with image-capable models (#51392)
    const configProviders = cfg?.models?.providers;
    if (configProviders && typeof configProviders === "object") {
        for (const [providerKey, providerCfg] of Object.entries(configProviders)) {
            if (!providerKey?.trim()) {
                continue;
            }
            const normalizedKey = normalizeMediaProviderId(providerKey);
            if (registry.has(normalizedKey)) {
                continue;
            }
            const models = providerCfg.models ?? [];
            const hasImageModel = models.some((m) => Array.isArray(m?.input) && m.input.includes("image"));
            if (hasImageModel) {
                const autoProvider = {
                    id: normalizedKey,
                    capabilities: ["image"],
                    describeImage: describeImageWithModel,
                    describeImages: describeImagesWithModel,
                };
                mergeProviderIntoRegistry(registry, autoProvider);
            }
        }
    }
    if (overrides) {
        for (const [key, provider] of Object.entries(overrides)) {
            const normalizedKey = normalizeMediaProviderId(key);
            const existing = registry.get(normalizedKey);
            const merged = existing
                ? {
                    ...existing,
                    ...provider,
                    capabilities: provider.capabilities ?? existing.capabilities,
                    defaultModels: provider.defaultModels ?? existing.defaultModels,
                    autoPriority: provider.autoPriority ?? existing.autoPriority,
                    nativeDocumentInputs: provider.nativeDocumentInputs ?? existing.nativeDocumentInputs,
                }
                : provider;
            registry.set(normalizedKey, merged);
        }
    }
    return registry;
}
export function getMediaUnderstandingProvider(id, registry) {
    return registry.get(normalizeMediaProviderId(id));
}
//# sourceMappingURL=provider-registry.js.map