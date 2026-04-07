import { resolveProviderCacheTtlEligibility } from "../../plugins/provider-runtime.js";
import { isAnthropicFamilyCacheTtlEligible } from "./anthropic-family-cache-semantics.js";
import { isGooglePromptCacheEligible } from "./prompt-cache-retention.js";
export const CACHE_TTL_CUSTOM_TYPE = "qubit.cache-ttl";
export function isCacheTtlEligibleProvider(provider, modelId, modelApi) {
    const normalizedProvider = provider.toLowerCase();
    const normalizedModelId = modelId.toLowerCase();
    const pluginEligibility = resolveProviderCacheTtlEligibility({
        provider: normalizedProvider,
        context: {
            provider: normalizedProvider,
            modelId: normalizedModelId,
            modelApi,
        },
    });
    if (pluginEligibility !== undefined) {
        return pluginEligibility;
    }
    return (isAnthropicFamilyCacheTtlEligible({
        provider: normalizedProvider,
        modelId: normalizedModelId,
        modelApi,
    }) || isGooglePromptCacheEligible({ modelApi, modelId: normalizedModelId }));
}
export function readLastCacheTtlTimestamp(sessionManager) {
    const sm = sessionManager;
    if (!sm?.getEntries) {
        return null;
    }
    try {
        const entries = sm.getEntries();
        let last = null;
        for (let i = entries.length - 1; i >= 0; i--) {
            const entry = entries[i];
            if (entry?.type !== "custom" || entry?.customType !== CACHE_TTL_CUSTOM_TYPE) {
                continue;
            }
            const data = entry?.data;
            const ts = typeof data?.timestamp === "number" ? data.timestamp : null;
            if (ts && Number.isFinite(ts)) {
                last = ts;
                break;
            }
        }
        return last;
    }
    catch {
        return null;
    }
}
export function appendCacheTtlTimestamp(sessionManager, data) {
    const sm = sessionManager;
    if (!sm?.appendCustomEntry) {
        return;
    }
    try {
        sm.appendCustomEntry(CACHE_TTL_CUSTOM_TYPE, data);
    }
    catch {
        // ignore persistence failures
    }
}
//# sourceMappingURL=cache-ttl.js.map