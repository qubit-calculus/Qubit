import type { ExtensionFactory, SessionManager } from "@mariozechner/pi-coding-agent";
import type { QubitConfig } from "../../config/config.js";
import type { ProviderRuntimeModel } from "../../plugins/types.js";
import { ensurePiCompactionReserveTokens } from "../pi-settings.js";
export declare function buildEmbeddedExtensionFactories(params: {
    cfg: QubitConfig | undefined;
    sessionManager: SessionManager;
    provider: string;
    modelId: string;
    model: ProviderRuntimeModel | undefined;
}): ExtensionFactory[];
export { ensurePiCompactionReserveTokens };
//# sourceMappingURL=extensions.d.ts.map