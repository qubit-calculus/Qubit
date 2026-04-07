import { emptyPluginConfigSchema } from "../plugins/config-schema.js";
import { createCachedLazyValueGetter } from "./lazy-value.js";
export { emptyPluginConfigSchema } from "../plugins/config-schema.js";
/**
 * Canonical entry helper for non-channel plugins.
 *
 * Use this for provider, tool, command, service, memory, and context-engine
 * plugins. Channel plugins should use `defineChannelPluginEntry(...)` from
 * `@qubit/core/plugin-sdk/core` so they inherit the channel capability wiring.
 */
export function definePluginEntry({ id, name, description, kind, configSchema = emptyPluginConfigSchema, register, }) {
    const getConfigSchema = createCachedLazyValueGetter(configSchema);
    return {
        id,
        name,
        description,
        ...(kind ? { kind } : {}),
        get configSchema() {
            return getConfigSchema();
        },
        register,
    };
}
//# sourceMappingURL=plugin-entry.js.map