// Narrow plugin-sdk surface for the bundled diffs plugin.
// Keep this list additive and scoped to the bundled diffs surface.

export { definePluginEntry } from "./plugin-entry.js";
export type { qubitConfig } from "../config/config.js";
export { resolvePreferredqubitTmpDir } from "../infra/tmp-qubit-dir.js";
export type {
  AnyAgentTool,
  qubitPluginApi,
  qubitPluginConfigSchema,
  qubitPluginToolContext,
  PluginLogger,
} from "../plugins/types.js";
