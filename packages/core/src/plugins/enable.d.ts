import type { qubitConfig } from "../config/config.js";
export type PluginEnableResult = {
    config: qubitConfig;
    enabled: boolean;
    reason?: string;
};
export declare function enablePluginInConfig(cfg: qubitConfig, pluginId: string): PluginEnableResult;
//# sourceMappingURL=enable.d.ts.map