// Manual facade. Keep loader boundary explicit.
type FacadeModule = typeof import("@qubit/anthropic/api.js");
import { loadBundledPluginPublicSurfaceModuleSync } from "./facade-runtime.js";

function loadFacadeModule(): FacadeModule {
  return loadBundledPluginPublicSurfaceModuleSync<FacadeModule>({
    dirName: "anthropic",
    artifactBasename: "api.js",
  });
}
export const QUBIT_CLI_BACKEND_ID: FacadeModule["CLAUDE_CLI_BACKEND_ID"] =
  loadFacadeModule()["CLAUDE_CLI_BACKEND_ID"];
/** @deprecated Use QUBIT_CLI_BACKEND_ID */
export const CLAUDE_CLI_BACKEND_ID = QUBIT_CLI_BACKEND_ID;
export const isQubitCliProvider: FacadeModule["isClaudeCliProvider"] = ((...args) =>
  loadFacadeModule()["isClaudeCliProvider"](...args)) as FacadeModule["isClaudeCliProvider"];
/** @deprecated Use isQubitCliProvider */
export const isClaudeCliProvider = isQubitCliProvider;
