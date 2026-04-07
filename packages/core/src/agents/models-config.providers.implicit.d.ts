import type { QubitConfig } from "../config/config.js";
import type { ProviderConfig } from "./models-config.providers.secrets.js";
type ImplicitProviderParams = {
    agentDir: string;
    config?: QubitConfig;
    env?: NodeJS.ProcessEnv;
    workspaceDir?: string;
    explicitProviders?: Record<string, ProviderConfig> | null;
};
export declare function resolveImplicitProviders(params: ImplicitProviderParams): Promise<NonNullable<QubitConfig["models"]>["providers"]>;
export {};
//# sourceMappingURL=models-config.providers.implicit.d.ts.map