import type { QubitConfig } from "../config/config.js";
import type { BundleMcpDiagnostic, BundleMcpServerConfig } from "../plugins/bundle-mcp.js";
export type EmbeddedPiMcpConfig = {
    mcpServers: Record<string, BundleMcpServerConfig>;
    diagnostics: BundleMcpDiagnostic[];
};
export declare function loadEmbeddedPiMcpConfig(params: {
    workspaceDir: string;
    cfg?: QubitConfig;
}): EmbeddedPiMcpConfig;
//# sourceMappingURL=embedded-pi-mcp.d.ts.map