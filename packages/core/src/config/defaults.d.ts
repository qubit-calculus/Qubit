import type { QubitConfig } from "./types.js";
type WarnState = {
    warned: boolean;
};
export declare function resolveNormalizedProviderModelMaxTokens(params: {
    providerId: string;
    modelId: string;
    contextWindow: number;
    rawMaxTokens: number;
}): number;
export type SessionDefaultsOptions = {
    warn?: (message: string) => void;
    warnState?: WarnState;
};
export declare function applyMessageDefaults(cfg: QubitConfig): QubitConfig;
export declare function applySessionDefaults(cfg: QubitConfig, options?: SessionDefaultsOptions): QubitConfig;
export declare function applyTalkApiKey(config: QubitConfig): QubitConfig;
export declare function applyTalkConfigNormalization(config: QubitConfig): QubitConfig;
export declare function applyModelDefaults(cfg: QubitConfig): QubitConfig;
export declare function applyAgentDefaults(cfg: QubitConfig): QubitConfig;
export declare function applyLoggingDefaults(cfg: QubitConfig): QubitConfig;
export declare function applyContextPruningDefaults(cfg: QubitConfig): QubitConfig;
export declare function applyCompactionDefaults(cfg: QubitConfig): QubitConfig;
export declare function resetSessionDefaultsWarningForTests(): void;
export {};
//# sourceMappingURL=defaults.d.ts.map