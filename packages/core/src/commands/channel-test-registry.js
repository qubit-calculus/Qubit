import { listBundledChannelPlugins, setBundledChannelRuntime, } from "../channels/plugins/bundled.js";
import { setActivePluginRegistry } from "../plugins/runtime.js";
import { createTestRegistry } from "../test-utils/channel-plugins.js";
function resolveChannelPluginsForTests(onlyPluginIds) {
    const scopedIds = onlyPluginIds ? new Set(onlyPluginIds) : null;
    return listBundledChannelPlugins().filter((plugin) => !scopedIds || scopedIds.has(plugin.id));
}
function createChannelTestRuntime() {
    return {
        state: {
            resolveStateDir: (_env, homeDir) => (homeDir ?? (() => "/tmp"))(),
        },
    };
}
export function setChannelPluginRegistryForTests(onlyPluginIds) {
    const plugins = resolveChannelPluginsForTests(onlyPluginIds);
    const runtime = createChannelTestRuntime();
    for (const plugin of plugins) {
        try {
            setBundledChannelRuntime(plugin.id, runtime);
        }
        catch {
            // Most bundled channels do not need a runtime setter for contract tests.
        }
    }
    const channels = plugins.map((plugin) => ({
        pluginId: plugin.id,
        plugin,
        source: "test",
    }));
    setActivePluginRegistry(createTestRegistry(channels));
}
export function setDefaultChannelPluginRegistryForTests() {
    setChannelPluginRegistryForTests();
}
//# sourceMappingURL=channel-test-registry.js.map