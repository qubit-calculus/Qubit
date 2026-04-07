import type { QubitConfig } from "../config/types.js";
export type ProviderModelRef = {
    provider: string;
    model: string;
};
export declare function resolveConfiguredProviderFallback(params: {
    cfg: Pick<QubitConfig, "models">;
    defaultProvider: string;
    defaultModel?: string;
}): ProviderModelRef | null;
//# sourceMappingURL=configured-provider-fallback.d.ts.map