import type { QubitConfig } from "../../config/config.js";
import type { CliBackendConfig } from "../../config/types.js";
import { type BundleMcpConfig } from "../../plugins/bundle-mcp.js";
type PreparedCliBundleMcpConfig = {
    backend: CliBackendConfig;
    cleanup?: () => Promise<void>;
    mcpConfigHash?: string;
    env?: Record<string, string>;
};
export declare function prepareCliBundleMcpConfig(params: {
    enabled: boolean;
    backend: CliBackendConfig;
    workspaceDir: string;
    config?: QubitConfig;
    additionalConfig?: BundleMcpConfig;
    env?: Record<string, string>;
    warn?: (message: string) => void;
}): Promise<PreparedCliBundleMcpConfig>;
export {};
//# sourceMappingURL=bundle-mcp.d.ts.map