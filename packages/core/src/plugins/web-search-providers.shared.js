import { resolveBundledPluginCompatibleActivationInputs } from "./activation-context.js";
import {} from "./config-state.js";
import { resolveManifestContractPluginIds } from "./manifest-registry.js";
function resolveBundledWebSearchCompatPluginIds(params) {
    return resolveManifestContractPluginIds({
        contract: "webSearchProviders",
        origin: "bundled",
        config: params.config,
        workspaceDir: params.workspaceDir,
        env: params.env,
    });
}
function compareWebSearchProvidersAlphabetically(left, right) {
    return left.id.localeCompare(right.id) || left.pluginId.localeCompare(right.pluginId);
}
export function sortWebSearchProviders(providers) {
    return providers.toSorted(compareWebSearchProvidersAlphabetically);
}
export function sortWebSearchProvidersForAutoDetect(providers) {
    return providers.toSorted((left, right) => {
        const leftOrder = left.autoDetectOrder ?? Number.MAX_SAFE_INTEGER;
        const rightOrder = right.autoDetectOrder ?? Number.MAX_SAFE_INTEGER;
        if (leftOrder !== rightOrder) {
            return leftOrder - rightOrder;
        }
        return compareWebSearchProvidersAlphabetically(left, right);
    });
}
export function resolveBundledWebSearchResolutionConfig(params) {
    const activation = resolveBundledPluginCompatibleActivationInputs({
        rawConfig: params.config,
        env: params.env,
        workspaceDir: params.workspaceDir,
        applyAutoEnable: true,
        compatMode: {
            allowlist: params.bundledAllowlistCompat,
            enablement: "always",
            vitest: true,
        },
        resolveCompatPluginIds: resolveBundledWebSearchCompatPluginIds,
    });
    return {
        config: activation.config,
        normalized: activation.normalized,
        activationSourceConfig: activation.activationSourceConfig,
        autoEnabledReasons: activation.autoEnabledReasons,
    };
}
//# sourceMappingURL=web-search-providers.shared.js.map