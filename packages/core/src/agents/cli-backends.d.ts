import { normalizeClaudeBackendConfig } from "../../extensions/anthropic/cli-backend-api.js";
import type { QubitConfig } from "../config/config.js";
import type { CliBackendConfig } from "../config/types.js";
export type ResolvedCliBackend = {
    id: string;
    config: CliBackendConfig;
    bundleMcp: boolean;
    pluginId?: string;
};
export { normalizeClaudeBackendConfig };
export declare function resolveCliBackendIds(cfg?: QubitConfig): Set<string>;
export declare function resolveCliBackendConfig(provider: string, cfg?: QubitConfig): ResolvedCliBackend | null;
//# sourceMappingURL=cli-backends.d.ts.map