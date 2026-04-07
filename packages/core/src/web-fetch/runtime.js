import { normalizeSecretInputString, resolveSecretInputRef } from "../config/types.secrets.js";
import { logVerbose } from "../globals.js";
import { resolvePluginWebFetchProviders } from "../plugins/web-fetch-providers.runtime.js";
import { sortWebFetchProvidersForAutoDetect } from "../plugins/web-fetch-providers.shared.js";
import { getActiveRuntimeWebToolsMetadata } from "../secrets/runtime.js";
import { normalizeSecretInput } from "../utils/normalize-secret-input.js";
function resolveFetchConfig(cfg) {
    const fetch = cfg?.tools?.web?.fetch;
    if (!fetch || typeof fetch !== "object") {
        return undefined;
    }
    return fetch;
}
export function resolveWebFetchEnabled(params) {
    if (typeof params.fetch?.enabled === "boolean") {
        return params.fetch.enabled;
    }
    return true;
}
function readProviderEnvValue(envVars) {
    for (const envVar of envVars) {
        const value = normalizeSecretInput(process.env[envVar]);
        if (value) {
            return value;
        }
    }
    return undefined;
}
function providerRequiresCredential(provider) {
    return provider.requiresCredential !== false;
}
function hasEntryCredential(provider, config, fetch) {
    if (!providerRequiresCredential(provider)) {
        return true;
    }
    const configuredValue = provider.getConfiguredCredentialValue?.(config);
    const rawValue = configuredValue ?? provider.getCredentialValue(fetch);
    const configuredRef = resolveSecretInputRef({
        value: rawValue,
    }).ref;
    if (configuredRef && configuredRef.source !== "env") {
        return true;
    }
    const fromConfig = normalizeSecretInput(normalizeSecretInputString(rawValue));
    return Boolean(fromConfig || readProviderEnvValue(provider.envVars));
}
export function listWebFetchProviders(params) {
    return resolvePluginWebFetchProviders({
        config: params?.config,
        bundledAllowlistCompat: true,
        origin: "bundled",
    });
}
export function listConfiguredWebFetchProviders(params) {
    return resolvePluginWebFetchProviders({
        config: params?.config,
        bundledAllowlistCompat: true,
    });
}
export function resolveWebFetchProviderId(params) {
    const providers = sortWebFetchProvidersForAutoDetect(params.providers ??
        resolvePluginWebFetchProviders({
            config: params.config,
            bundledAllowlistCompat: true,
            origin: "bundled",
        }));
    const raw = params.fetch && "provider" in params.fetch && typeof params.fetch.provider === "string"
        ? params.fetch.provider.trim().toLowerCase()
        : "";
    if (raw) {
        const explicit = providers.find((provider) => provider.id === raw);
        if (explicit) {
            return explicit.id;
        }
    }
    for (const provider of providers) {
        if (!providerRequiresCredential(provider)) {
            logVerbose(`web_fetch: ${raw ? `invalid configured provider "${raw}", ` : ""}auto-detected keyless provider "${provider.id}"`);
            return provider.id;
        }
        if (!hasEntryCredential(provider, params.config, params.fetch)) {
            continue;
        }
        logVerbose(`web_fetch: ${raw ? `invalid configured provider "${raw}", ` : ""}auto-detected "${provider.id}" from available API keys`);
        return provider.id;
    }
    return "";
}
export function resolveWebFetchDefinition(options) {
    const fetch = resolveFetchConfig(options?.config);
    const runtimeWebFetch = options?.runtimeWebFetch ?? getActiveRuntimeWebToolsMetadata()?.fetch;
    if (!resolveWebFetchEnabled({ fetch, sandboxed: options?.sandboxed })) {
        return null;
    }
    const providers = sortWebFetchProvidersForAutoDetect(resolvePluginWebFetchProviders({
        config: options?.config,
        bundledAllowlistCompat: true,
        origin: "bundled",
    })).filter(Boolean);
    if (providers.length === 0) {
        return null;
    }
    const providerId = options?.providerId ??
        runtimeWebFetch?.selectedProvider ??
        runtimeWebFetch?.providerConfigured ??
        resolveWebFetchProviderId({ config: options?.config, fetch, providers });
    if (!providerId) {
        return null;
    }
    const provider = providers.find((entry) => entry.id === providerId);
    if (!provider) {
        return null;
    }
    const definition = provider.createTool({
        config: options?.config,
        fetchConfig: fetch,
        runtimeMetadata: runtimeWebFetch,
    });
    if (!definition) {
        return null;
    }
    return { provider, definition };
}
//# sourceMappingURL=runtime.js.map