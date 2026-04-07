import type { QubitConfig } from "../config/config.js";
import type { HookInstallRecord } from "../config/types.hooks.js";
export type HookInstallUpdate = HookInstallRecord & {
    hookId: string;
};
export declare function recordHookInstall(cfg: QubitConfig, update: HookInstallUpdate): QubitConfig;
//# sourceMappingURL=installs.d.ts.map