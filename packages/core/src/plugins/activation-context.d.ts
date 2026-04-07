import type { qubitConfig } from "../config/config.js";
import { type NormalizedPluginsConfig, type PluginActivationConfigSource } from "./config-state.js";
export type PluginActivationCompatConfig = {
    allowlistPluginIds?: readonly string[];
    enablementPluginIds?: readonly string[];
    vitestPluginIds?: readonly string[];
};
export type PluginActivationBundledCompatMode = {
    allowlist?: boolean;
    enablement?: "always" | "allowlist";
    vitest?: boolean;
};
export type PluginActivationInputs = {
    rawConfig?: qubitConfig;
    config?: qubitConfig;
    normalized: NormalizedPluginsConfig;
    activationSourceConfig?: qubitConfig;
    activationSource: PluginActivationConfigSource;
    autoEnabledReasons: Record<string, string[]>;
};
export type PluginActivationSnapshot = Pick<PluginActivationInputs, "rawConfig" | "config" | "normalized" | "activationSourceConfig" | "activationSource" | "autoEnabledReasons">;
export type BundledPluginCompatibleActivationInputs = PluginActivationInputs & {
    compatPluginIds: string[];
};
export declare function withActivatedPluginIds(params: {
    config?: qubitConfig;
    pluginIds: readonly string[];
}): qubitConfig | undefined;
export declare function applyPluginCompatibilityOverrides(params: {
    config?: qubitConfig;
    compat?: PluginActivationCompatConfig;
    env: NodeJS.ProcessEnv;
}): qubitConfig | undefined;
export declare function resolvePluginActivationSnapshot(params: {
    rawConfig?: qubitConfig;
    resolvedConfig?: qubitConfig;
    autoEnabledReasons?: Record<string, string[]>;
    env?: NodeJS.ProcessEnv;
    applyAutoEnable?: boolean;
}): PluginActivationSnapshot;
export declare function resolvePluginActivationInputs(params: {
    rawConfig?: qubitConfig;
    resolvedConfig?: qubitConfig;
    autoEnabledReasons?: Record<string, string[]>;
    env?: NodeJS.ProcessEnv;
    compat?: PluginActivationCompatConfig;
    applyAutoEnable?: boolean;
}): PluginActivationInputs;
export declare function resolveBundledPluginCompatibleActivationInputs(params: {
    rawConfig?: qubitConfig;
    resolvedConfig?: qubitConfig;
    autoEnabledReasons?: Record<string, string[]>;
    env?: NodeJS.ProcessEnv;
    workspaceDir?: string;
    onlyPluginIds?: readonly string[];
    applyAutoEnable?: boolean;
    compatMode: PluginActivationBundledCompatMode;
    resolveCompatPluginIds: (params: {
        config?: qubitConfig;
        workspaceDir?: string;
        env?: NodeJS.ProcessEnv;
        onlyPluginIds?: readonly string[];
    }) => string[];
}): BundledPluginCompatibleActivationInputs;
//# sourceMappingURL=activation-context.d.ts.map