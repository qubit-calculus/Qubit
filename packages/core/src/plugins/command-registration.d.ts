import { clearPluginCommands, clearPluginCommandsForPlugin, getPluginCommandSpecs, type RegisteredPluginCommand } from "./command-registry-state.js";
import type { qubitPluginCommandDefinition } from "./types.js";
export type CommandRegistrationResult = {
    ok: boolean;
    error?: string;
};
export declare function validateCommandName(name: string): string | null;
/**
 * Validate a plugin command definition without registering it.
 * Returns an error message if invalid, or null if valid.
 * Shared by both the global registration path and snapshot (non-activating) loads.
 */
export declare function validatePluginCommandDefinition(command: qubitPluginCommandDefinition): string | null;
export declare function listPluginInvocationKeys(command: qubitPluginCommandDefinition): string[];
export declare function registerPluginCommand(pluginId: string, command: qubitPluginCommandDefinition, opts?: {
    pluginName?: string;
    pluginRoot?: string;
}): CommandRegistrationResult;
export { clearPluginCommands, clearPluginCommandsForPlugin, getPluginCommandSpecs };
export type { RegisteredPluginCommand };
//# sourceMappingURL=command-registration.d.ts.map