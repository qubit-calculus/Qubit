import type { qubitConfig } from "../config/config.js";
export type ClaudeBundleCommandSpec = {
    pluginId: string;
    rawName: string;
    description: string;
    promptTemplate: string;
    sourceFilePath: string;
};
export declare function loadEnabledClaudeBundleCommands(params: {
    workspaceDir: string;
    cfg?: qubitConfig;
}): ClaudeBundleCommandSpec[];
//# sourceMappingURL=bundle-commands.d.ts.map