import type { QubitConfig } from "../config/config.js";
import { type HookInstallUpdate } from "../hooks/installs.js";
import { type PluginInstallUpdate } from "../plugins/installs.js";
export declare function persistPluginInstall(params: {
    config: QubitConfig;
    baseHash?: string;
    pluginId: string;
    install: Omit<PluginInstallUpdate, "pluginId">;
    successMessage?: string;
    warningMessage?: string;
}): Promise<QubitConfig>;
export declare function persistHookPackInstall(params: {
    config: QubitConfig;
    baseHash?: string;
    hookPackId: string;
    hooks: string[];
    install: Omit<HookInstallUpdate, "hookId" | "hooks">;
    successMessage?: string;
}): Promise<QubitConfig>;
//# sourceMappingURL=plugins-install-persist.d.ts.map