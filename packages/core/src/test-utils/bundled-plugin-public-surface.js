import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadBundledPluginPublicSurfaceModuleSync } from "../plugin-sdk/facade-runtime.js";
import { findBundledPluginMetadataById, } from "../plugins/bundled-plugin-metadata.js";
import { resolveLoaderPackageRoot } from "../plugins/sdk-alias.js";
const QUBIT_PACKAGE_ROOT = resolveLoaderPackageRoot({
    modulePath: fileURLToPath(import.meta.url),
    moduleUrl: import.meta.url,
}) ?? fileURLToPath(new URL("../..", import.meta.url));
function findBundledPluginMetadata(pluginId) {
    const metadata = findBundledPluginMetadataById(pluginId);
    if (!metadata) {
        throw new Error(`Unknown bundled plugin id: ${pluginId}`);
    }
    return metadata;
}
export function loadBundledPluginPublicSurfaceSync(params) {
    const metadata = findBundledPluginMetadata(params.pluginId);
    return loadBundledPluginPublicSurfaceModuleSync({
        dirName: metadata.dirName,
        artifactBasename: params.artifactBasename,
    });
}
export function loadBundledPluginTestApiSync(pluginId) {
    return loadBundledPluginPublicSurfaceSync({
        pluginId,
        artifactBasename: "test-api.js",
    });
}
export function resolveRelativeBundledPluginPublicModuleId(params) {
    const metadata = findBundledPluginMetadata(params.pluginId);
    const fromFilePath = fileURLToPath(params.fromModuleUrl);
    const targetPath = path.resolve(QUBIT_PACKAGE_ROOT, "extensions", metadata.dirName, params.artifactBasename);
    const relativePath = path
        .relative(path.dirname(fromFilePath), targetPath)
        .replaceAll(path.sep, "/");
    return relativePath.startsWith(".") ? relativePath : `./${relativePath}`;
}
//# sourceMappingURL=bundled-plugin-public-surface.js.map