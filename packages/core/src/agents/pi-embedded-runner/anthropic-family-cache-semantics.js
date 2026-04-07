export function isAnthropicModelRef(modelId) {
    return modelId.trim().toLowerCase().startsWith("anthropic/");
}
export function isAnthropicBedrockModel(modelId) {
    const normalized = modelId.trim().toLowerCase();
    return normalized.includes("anthropic.claude") || normalized.includes("anthropic/claude");
}
export function isOpenRouterAnthropicModelRef(provider, modelId) {
    return provider.trim().toLowerCase() === "openrouter" && isAnthropicModelRef(modelId);
}
export function isAnthropicFamilyCacheTtlEligible(params) {
    const normalizedProvider = params.provider.trim().toLowerCase();
    if (normalizedProvider === "anthropic" || normalizedProvider === "anthropic-vertex") {
        return true;
    }
    if (normalizedProvider === "amazon-bedrock") {
        return isAnthropicBedrockModel(params.modelId);
    }
    return params.modelApi === "anthropic-messages";
}
export function resolveAnthropicCacheRetentionFamily(params) {
    const normalizedProvider = params.provider.trim().toLowerCase();
    if (normalizedProvider === "anthropic" || normalizedProvider === "anthropic-vertex") {
        return "anthropic-direct";
    }
    if (normalizedProvider === "amazon-bedrock" &&
        params.hasExplicitCacheConfig &&
        typeof params.modelId === "string" &&
        isAnthropicBedrockModel(params.modelId)) {
        return "anthropic-bedrock";
    }
    if (normalizedProvider !== "amazon-bedrock" &&
        params.hasExplicitCacheConfig &&
        params.modelApi === "anthropic-messages") {
        return "custom-anthropic-api";
    }
    return undefined;
}
//# sourceMappingURL=anthropic-family-cache-semantics.js.map