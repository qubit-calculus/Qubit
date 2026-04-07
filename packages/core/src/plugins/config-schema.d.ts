import { type ZodTypeAny } from "zod";
import type { PluginConfigUiHint, qubitPluginConfigSchema } from "./types.js";
type BuildPluginConfigSchemaOptions = {
    uiHints?: Record<string, PluginConfigUiHint>;
    safeParse?: qubitPluginConfigSchema["safeParse"];
};
export declare function buildPluginConfigSchema(schema: ZodTypeAny, options?: BuildPluginConfigSchemaOptions): qubitPluginConfigSchema;
export declare function emptyPluginConfigSchema(): qubitPluginConfigSchema;
export {};
//# sourceMappingURL=config-schema.d.ts.map