import type { AgentTool } from "@mariozechner/pi-agent-core";
import type { TSchema } from "@sinclair/typebox";
import type { QubitConfig } from "../../config/config.js";
import type { ProviderRuntimeModel } from "../../plugins/types.js";
type ProviderToolSchemaParams<TSchemaType extends TSchema = TSchema, TResult = unknown> = {
    tools: AgentTool<TSchemaType, TResult>[];
    provider: string;
    config?: QubitConfig;
    workspaceDir?: string;
    env?: NodeJS.ProcessEnv;
    modelId?: string;
    modelApi?: string | null;
    model?: ProviderRuntimeModel;
};
/**
 * Runs provider-owned tool-schema normalization without encoding provider
 * families in the embedded runner.
 */
export declare function normalizeProviderToolSchemas<TSchemaType extends TSchema = TSchema, TResult = unknown>(params: ProviderToolSchemaParams<TSchemaType, TResult>): AgentTool<TSchemaType, TResult>[];
/**
 * Logs provider-owned tool-schema diagnostics after normalization.
 */
export declare function logProviderToolSchemaDiagnostics(params: ProviderToolSchemaParams): void;
export {};
//# sourceMappingURL=tool-schema-runtime.d.ts.map