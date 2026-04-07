import { type ModelAliasIndex } from "../../agents/model-selection.js";
import type { QubitConfig } from "../../config/config.js";
export declare function resolveDefaultModel(params: {
    cfg: QubitConfig;
    agentId?: string;
}): {
    defaultProvider: string;
    defaultModel: string;
    aliasIndex: ModelAliasIndex;
};
//# sourceMappingURL=directive-handling.defaults.d.ts.map