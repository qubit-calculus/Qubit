// Narrow plugin-sdk surface for the bundled diffs plugin.
// Keep this list additive and scoped to the bundled diffs surface.

export { definePluginEntry } from "./plugin-entry.js";
export type { QubitConfig } from "../config/config.js";
export { resolvePreferredQubitTmpDir } from "../infra/tmp-qubit-dir.js";
export type {
  AnyAgentTool,
  QubitPluginApi,
  QubitPluginConfigSchema,
  QubitPluginToolContext,
  PluginLogger,
} from "../plugins/types.js";
