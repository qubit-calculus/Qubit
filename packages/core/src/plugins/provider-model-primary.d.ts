import type { qubitConfig } from "../config/config.js";
import type { AgentModelListConfig } from "../config/types.js";
export declare function resolvePrimaryModel(model?: AgentModelListConfig | string): string | undefined;
export declare function applyAgentDefaultPrimaryModel(params: {
    cfg: qubitConfig;
    model: string;
    legacyModels?: Set<string>;
}): {
    next: qubitConfig;
    changed: boolean;
};
export declare function applyPrimaryModel(cfg: qubitConfig, model: string): qubitConfig;
//# sourceMappingURL=provider-model-primary.d.ts.map