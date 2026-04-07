import type { QubitConfig } from "../config/config.js";
import { type ResolverContext } from "./runtime-shared.js";
import type { RuntimeWebDiagnostic, RuntimeWebDiagnosticCode, RuntimeWebFetchMetadata, RuntimeWebSearchMetadata, RuntimeWebToolsMetadata } from "./runtime-web-tools.types.js";
export type { RuntimeWebDiagnostic, RuntimeWebDiagnosticCode, RuntimeWebFetchMetadata, RuntimeWebSearchMetadata, RuntimeWebToolsMetadata, };
export declare function resolveRuntimeWebTools(params: {
    sourceConfig: QubitConfig;
    resolvedConfig: QubitConfig;
    context: ResolverContext;
}): Promise<RuntimeWebToolsMetadata>;
//# sourceMappingURL=runtime-web-tools.d.ts.map