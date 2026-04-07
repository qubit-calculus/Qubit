import type { QubitConfig } from "../config/config.js";
import type { PluginWebFetchProviderEntry, WebFetchProviderToolDefinition } from "../plugins/types.js";
import type { RuntimeWebFetchMetadata } from "../secrets/runtime-web-tools.types.js";
type WebFetchConfig = NonNullable<QubitConfig["tools"]>["web"] extends infer Web ? Web extends {
    fetch?: infer Fetch;
} ? Fetch : undefined : undefined;
export type ResolveWebFetchDefinitionParams = {
    config?: QubitConfig;
    sandboxed?: boolean;
    runtimeWebFetch?: RuntimeWebFetchMetadata;
    providerId?: string;
    preferRuntimeProviders?: boolean;
};
export declare function resolveWebFetchEnabled(params: {
    fetch?: WebFetchConfig;
    sandboxed?: boolean;
}): boolean;
export declare function listWebFetchProviders(params?: {
    config?: QubitConfig;
}): PluginWebFetchProviderEntry[];
export declare function listConfiguredWebFetchProviders(params?: {
    config?: QubitConfig;
}): PluginWebFetchProviderEntry[];
export declare function resolveWebFetchProviderId(params: {
    fetch?: WebFetchConfig;
    config?: QubitConfig;
    providers?: PluginWebFetchProviderEntry[];
}): string;
export declare function resolveWebFetchDefinition(options?: ResolveWebFetchDefinitionParams): {
    provider: PluginWebFetchProviderEntry;
    definition: WebFetchProviderToolDefinition;
} | null;
export {};
//# sourceMappingURL=runtime.d.ts.map