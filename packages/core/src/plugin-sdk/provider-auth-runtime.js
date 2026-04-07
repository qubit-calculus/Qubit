// Public runtime auth helpers for provider plugins.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
export { resolveEnvApiKey } from "../agents/model-auth-env.js";
export { NON_ENV_SECRETREF_MARKER } from "../agents/model-auth-markers.js";
export { requireApiKey, resolveAwsSdkEnvVarName, } from "../agents/model-auth-runtime-shared.js";
const RUNTIME_MODEL_AUTH_CANDIDATES = [
    "./runtime-model-auth.runtime",
    "../plugins/runtime/runtime-model-auth.runtime",
];
const RUNTIME_MODEL_AUTH_EXTENSIONS = [".js", ".ts", ".mjs", ".mts", ".cjs", ".cts"];
function resolveRuntimeModelAuthModuleHref() {
    const baseDir = path.dirname(fileURLToPath(import.meta.url));
    for (const relativeBase of RUNTIME_MODEL_AUTH_CANDIDATES) {
        for (const ext of RUNTIME_MODEL_AUTH_EXTENSIONS) {
            const candidate = path.resolve(baseDir, `${relativeBase}${ext}`);
            if (fs.existsSync(candidate)) {
                return pathToFileURL(candidate).href;
            }
        }
    }
    throw new Error(`Unable to resolve runtime model auth module from ${import.meta.url}`);
}
async function loadRuntimeModelAuthModule() {
    return (await import(resolveRuntimeModelAuthModuleHref()));
}
export async function resolveApiKeyForProvider(params) {
    const { resolveApiKeyForProvider } = await loadRuntimeModelAuthModule();
    return resolveApiKeyForProvider(params);
}
//# sourceMappingURL=provider-auth-runtime.js.map