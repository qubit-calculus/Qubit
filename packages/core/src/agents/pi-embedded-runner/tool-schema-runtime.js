import { inspectProviderToolSchemasWithPlugin, normalizeProviderToolSchemasWithPlugin, } from "../../plugins/provider-runtime.js";
import { log } from "./logger.js";
/**
 * Runs provider-owned tool-schema normalization without encoding provider
 * families in the embedded runner.
 */
export function normalizeProviderToolSchemas(params) {
    const provider = params.provider.trim();
    const pluginNormalized = normalizeProviderToolSchemasWithPlugin({
        provider,
        config: params.config,
        workspaceDir: params.workspaceDir,
        env: params.env,
        context: {
            config: params.config,
            workspaceDir: params.workspaceDir,
            env: params.env,
            provider,
            modelId: params.modelId,
            modelApi: params.modelApi,
            model: params.model,
            tools: params.tools,
        },
    });
    return Array.isArray(pluginNormalized)
        ? pluginNormalized
        : params.tools;
}
/**
 * Logs provider-owned tool-schema diagnostics after normalization.
 */
export function logProviderToolSchemaDiagnostics(params) {
    const provider = params.provider.trim();
    const diagnostics = inspectProviderToolSchemasWithPlugin({
        provider,
        config: params.config,
        workspaceDir: params.workspaceDir,
        env: params.env,
        context: {
            config: params.config,
            workspaceDir: params.workspaceDir,
            env: params.env,
            provider,
            modelId: params.modelId,
            modelApi: params.modelApi,
            model: params.model,
            tools: params.tools,
        },
    });
    if (!Array.isArray(diagnostics)) {
        return;
    }
    log.info("provider tool schema snapshot", {
        provider: params.provider,
        toolCount: params.tools.length,
        tools: params.tools.map((tool, index) => `${index}:${tool.name}`),
    });
    for (const diagnostic of diagnostics) {
        log.warn("provider tool schema diagnostic", {
            provider: params.provider,
            index: diagnostic.toolIndex,
            tool: diagnostic.toolName,
            violations: diagnostic.violations.slice(0, 12),
            violationCount: diagnostic.violations.length,
        });
    }
}
//# sourceMappingURL=tool-schema-runtime.js.map