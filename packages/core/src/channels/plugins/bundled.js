import fs from "node:fs";
import path from "node:path";
import { createJiti } from "jiti";
import { openBoundaryFileSync } from "../../infra/boundary-file-read.js";
import { createSubsystemLogger } from "../../logging/subsystem.js";
import { discoverQubitPlugins } from "../../plugins/discovery.js";
import { loadPluginManifestRegistry } from "../../plugins/manifest-registry.js";
import { buildPluginLoaderAliasMap, buildPluginLoaderJitiOptions, shouldPreferNativeJiti, } from "../../plugins/sdk-alias.js";
const BUNDLED_CHANNEL_ENTRY_BASENAMES = [
    "channel-entry.ts",
    "channel-entry.mts",
    "channel-entry.js",
    "channel-entry.mjs",
];
const log = createSubsystemLogger("channels");
function resolveChannelPluginModuleEntry(moduleExport) {
    const resolveNamedFallback = (value) => {
        if (!value || typeof value !== "object") {
            return null;
        }
        const entries = Object.entries(value).filter(([key]) => key !== "default");
        const pluginCandidates = entries.filter(([key, candidate]) => key.endsWith("Plugin") &&
            !!candidate &&
            typeof candidate === "object" &&
            "id" in candidate);
        if (pluginCandidates.length !== 1) {
            return null;
        }
        const runtimeCandidates = entries.filter(([key, candidate]) => key.startsWith("set") && key.endsWith("Runtime") && typeof candidate === "function");
        return {
            channelPlugin: pluginCandidates[0][1],
            ...(runtimeCandidates.length === 1
                ? {
                    setChannelRuntime: runtimeCandidates[0][1],
                }
                : {}),
        };
    };
    const resolved = moduleExport &&
        typeof moduleExport === "object" &&
        "default" in moduleExport
        ? moduleExport.default
        : moduleExport;
    if (!resolved || typeof resolved !== "object") {
        return null;
    }
    const record = resolved;
    if (!record.channelPlugin || typeof record.channelPlugin !== "object") {
        return resolveNamedFallback(resolved) ?? resolveNamedFallback(moduleExport);
    }
    return {
        channelPlugin: record.channelPlugin,
        ...(typeof record.setChannelRuntime === "function"
            ? { setChannelRuntime: record.setChannelRuntime }
            : {}),
    };
}
function resolveChannelSetupModuleEntry(moduleExport) {
    const resolved = moduleExport &&
        typeof moduleExport === "object" &&
        "default" in moduleExport
        ? moduleExport.default
        : moduleExport;
    if (!resolved || typeof resolved !== "object") {
        return null;
    }
    const record = resolved;
    if (!record.plugin || typeof record.plugin !== "object") {
        return null;
    }
    return {
        plugin: record.plugin,
    };
}
function createModuleLoader() {
    const jitiLoaders = new Map();
    return (modulePath) => {
        const tryNative = shouldPreferNativeJiti(modulePath) || modulePath.includes(`${path.sep}dist${path.sep}`);
        const aliasMap = buildPluginLoaderAliasMap(modulePath, process.argv[1], import.meta.url);
        const cacheKey = JSON.stringify({
            tryNative,
            aliasMap: Object.entries(aliasMap).toSorted(([left], [right]) => left.localeCompare(right)),
        });
        const cached = jitiLoaders.get(cacheKey);
        if (cached) {
            return cached;
        }
        const loader = createJiti(import.meta.url, {
            ...buildPluginLoaderJitiOptions(aliasMap),
            tryNative,
        });
        jitiLoaders.set(cacheKey, loader);
        return loader;
    };
}
const loadModule = createModuleLoader();
function loadBundledModule(modulePath, rootDir) {
    const boundaryRoot = resolveCompiledBundledModulePath(rootDir);
    const opened = openBoundaryFileSync({
        absolutePath: modulePath,
        rootPath: boundaryRoot,
        boundaryLabel: "plugin root",
        rejectHardlinks: false,
        skipLexicalRootCheck: true,
    });
    if (!opened.ok) {
        throw new Error("plugin entry path escapes plugin root or fails alias checks");
    }
    const safePath = opened.path;
    fs.closeSync(opened.fd);
    return loadModule(safePath)(safePath);
}
function resolveCompiledBundledModulePath(modulePath) {
    const compiledDistModulePath = modulePath.replace(`${path.sep}dist-runtime${path.sep}`, `${path.sep}dist${path.sep}`);
    return compiledDistModulePath !== modulePath && fs.existsSync(compiledDistModulePath)
        ? compiledDistModulePath
        : modulePath;
}
function resolvePreferredBundledChannelSource(candidate, manifest) {
    for (const basename of BUNDLED_CHANNEL_ENTRY_BASENAMES) {
        const preferred = resolveCompiledBundledModulePath(path.resolve(candidate.rootDir, basename));
        if (fs.existsSync(preferred)) {
            return preferred;
        }
    }
    const declaredEntry = candidate.packageManifest?.extensions?.find((entry) => typeof entry === "string" && entry.trim().length > 0);
    if (declaredEntry) {
        return resolveCompiledBundledModulePath(path.resolve(candidate.rootDir, declaredEntry));
    }
    return resolveCompiledBundledModulePath(manifest.source);
}
function loadGeneratedBundledChannelEntries() {
    const discovery = discoverQubitPlugins({ cache: false });
    const manifestRegistry = loadPluginManifestRegistry({
        cache: false,
        config: {},
        candidates: discovery.candidates,
        diagnostics: discovery.diagnostics,
    });
    const manifestByRoot = new Map(manifestRegistry.plugins.map((plugin) => [plugin.rootDir, plugin]));
    const seenIds = new Set();
    const entries = [];
    for (const candidate of discovery.candidates) {
        const manifest = manifestByRoot.get(candidate.rootDir);
        if (!manifest || manifest.origin !== "bundled" || manifest.channels.length === 0) {
            continue;
        }
        if (seenIds.has(manifest.id)) {
            continue;
        }
        seenIds.add(manifest.id);
        try {
            const sourcePath = resolvePreferredBundledChannelSource(candidate, manifest);
            const entry = resolveChannelPluginModuleEntry(loadBundledModule(sourcePath, candidate.rootDir));
            if (!entry) {
                log.warn(`[channels] bundled channel entry ${manifest.id} missing channelPlugin export from ${sourcePath}; skipping`);
                continue;
            }
            const setupEntry = manifest.setupSource
                ? resolveChannelSetupModuleEntry(loadBundledModule(resolveCompiledBundledModulePath(manifest.setupSource), candidate.rootDir))
                : null;
            entries.push({
                id: manifest.id,
                entry,
                ...(setupEntry ? { setupEntry } : {}),
            });
        }
        catch (error) {
            log.warn(`[channels] failed to load bundled channel ${manifest.id} from ${candidate.source}: ${String(error)}`);
        }
    }
    return entries;
}
function buildBundledChannelPluginsById(plugins) {
    const byId = new Map();
    for (const plugin of plugins) {
        if (byId.has(plugin.id)) {
            throw new Error(`duplicate bundled channel plugin id: ${plugin.id}`);
        }
        byId.set(plugin.id, plugin);
    }
    return byId;
}
let cachedBundledChannelState = null;
function getBundledChannelState() {
    if (cachedBundledChannelState) {
        return cachedBundledChannelState;
    }
    const entries = loadGeneratedBundledChannelEntries();
    const plugins = entries.map(({ entry }) => entry.channelPlugin);
    const setupPlugins = entries.flatMap(({ setupEntry }) => {
        const plugin = setupEntry?.plugin;
        return plugin ? [plugin] : [];
    });
    const runtimeSettersById = new Map();
    for (const { entry } of entries) {
        if (entry.setChannelRuntime) {
            runtimeSettersById.set(entry.channelPlugin.id, entry.setChannelRuntime);
        }
    }
    cachedBundledChannelState = {
        entries,
        plugins,
        setupPlugins,
        pluginsById: buildBundledChannelPluginsById(plugins),
        runtimeSettersById,
    };
    return cachedBundledChannelState;
}
export function listBundledChannelPlugins() {
    return getBundledChannelState().plugins;
}
export function listBundledChannelSetupPlugins() {
    return getBundledChannelState().setupPlugins;
}
export function getBundledChannelPlugin(id) {
    return getBundledChannelState().pluginsById.get(id);
}
export function requireBundledChannelPlugin(id) {
    const plugin = getBundledChannelPlugin(id);
    if (!plugin) {
        throw new Error(`missing bundled channel plugin: ${id}`);
    }
    return plugin;
}
export function setBundledChannelRuntime(id, runtime) {
    const setter = getBundledChannelState().runtimeSettersById.get(id);
    if (!setter) {
        throw new Error(`missing bundled channel runtime setter: ${id}`);
    }
    setter(runtime);
}
//# sourceMappingURL=bundled.js.map