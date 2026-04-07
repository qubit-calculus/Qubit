import type { QubitConfig } from "../config/config.js";
import type { AgentModelEntryConfig } from "../config/types.agent-defaults.js";
import type { ModelApi, ModelDefinitionConfig, ModelProviderConfig } from "../config/types.models.js";
export type { QubitConfig, ModelApi, ModelDefinitionConfig, ModelProviderConfig };
export { resolveAgentModelFallbackValues, resolveAgentModelPrimaryValue, } from "../config/model-input.js";
export type AgentModelAliasEntry = string | {
    modelRef: string;
    alias?: string;
};
export type ProviderOnboardPresetAppliers<TArgs extends unknown[]> = {
    applyProviderConfig: (cfg: QubitConfig, ...args: TArgs) => QubitConfig;
    applyConfig: (cfg: QubitConfig, ...args: TArgs) => QubitConfig;
};
export declare function withAgentModelAliases(existing: Record<string, AgentModelEntryConfig> | undefined, aliases: readonly AgentModelAliasEntry[]): Record<string, AgentModelEntryConfig>;
export declare function applyOnboardAuthAgentModelsAndProviders(cfg: QubitConfig, params: {
    agentModels: Record<string, AgentModelEntryConfig>;
    providers: Record<string, ModelProviderConfig>;
}): QubitConfig;
export declare function applyAgentDefaultModelPrimary(cfg: QubitConfig, primary: string): QubitConfig;
export declare function applyProviderConfigWithDefaultModels(cfg: QubitConfig, params: {
    agentModels: Record<string, AgentModelEntryConfig>;
    providerId: string;
    api: ModelApi;
    baseUrl: string;
    defaultModels: ModelDefinitionConfig[];
    defaultModelId?: string;
}): QubitConfig;
export declare function applyProviderConfigWithDefaultModel(cfg: QubitConfig, params: {
    agentModels: Record<string, AgentModelEntryConfig>;
    providerId: string;
    api: ModelApi;
    baseUrl: string;
    defaultModel: ModelDefinitionConfig;
    defaultModelId?: string;
}): QubitConfig;
export declare function applyProviderConfigWithDefaultModelPreset(cfg: QubitConfig, params: {
    providerId: string;
    api: ModelApi;
    baseUrl: string;
    defaultModel: ModelDefinitionConfig;
    defaultModelId?: string;
    aliases?: readonly AgentModelAliasEntry[];
    primaryModelRef?: string;
}): QubitConfig;
export declare function createDefaultModelPresetAppliers<TArgs extends unknown[]>(params: {
    resolveParams: (cfg: QubitConfig, ...args: TArgs) => Omit<Parameters<typeof applyProviderConfigWithDefaultModelPreset>[1], "primaryModelRef"> | null | undefined;
    primaryModelRef: string;
}): ProviderOnboardPresetAppliers<TArgs>;
export declare function applyProviderConfigWithDefaultModelsPreset(cfg: QubitConfig, params: {
    providerId: string;
    api: ModelApi;
    baseUrl: string;
    defaultModels: ModelDefinitionConfig[];
    defaultModelId?: string;
    aliases?: readonly AgentModelAliasEntry[];
    primaryModelRef?: string;
}): QubitConfig;
export declare function createDefaultModelsPresetAppliers<TArgs extends unknown[]>(params: {
    resolveParams: (cfg: QubitConfig, ...args: TArgs) => Omit<Parameters<typeof applyProviderConfigWithDefaultModelsPreset>[1], "primaryModelRef"> | null | undefined;
    primaryModelRef: string;
}): ProviderOnboardPresetAppliers<TArgs>;
export declare function applyProviderConfigWithModelCatalog(cfg: QubitConfig, params: {
    agentModels: Record<string, AgentModelEntryConfig>;
    providerId: string;
    api: ModelApi;
    baseUrl: string;
    catalogModels: ModelDefinitionConfig[];
}): QubitConfig;
export declare function applyProviderConfigWithModelCatalogPreset(cfg: QubitConfig, params: {
    providerId: string;
    api: ModelApi;
    baseUrl: string;
    catalogModels: ModelDefinitionConfig[];
    aliases?: readonly AgentModelAliasEntry[];
    primaryModelRef?: string;
}): QubitConfig;
export declare function createModelCatalogPresetAppliers<TArgs extends unknown[]>(params: {
    resolveParams: (cfg: QubitConfig, ...args: TArgs) => Omit<Parameters<typeof applyProviderConfigWithModelCatalogPreset>[1], "primaryModelRef"> | null | undefined;
    primaryModelRef: string;
}): ProviderOnboardPresetAppliers<TArgs>;
export declare function ensureModelAllowlistEntry(params: {
    cfg: QubitConfig;
    modelRef: string;
    defaultProvider?: string;
}): QubitConfig;
//# sourceMappingURL=provider-onboard.d.ts.map