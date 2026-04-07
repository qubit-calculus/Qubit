/**
 * Sandbox — barrel exports for the WASM plugin sandbox system.
 *
 * Ref: srcodes/openclaw/src/agents/sandbox/types.ts (111 lines)
 * Ref: srcodes/openclaw/src/agents/sandbox/tool-policy.ts (259 lines)
 */

export type {
  OpaqueHandle,
  PluginManifest,
  PluginPermission,
  SandboxConfig,
  SandboxResult,
} from './types.js'

export { DEFAULT_SANDBOX_CONFIG } from './types.js'
export type { PluginAPIFacade } from './plugin-api.js'
export { PluginAPI, createPluginAPI, buildPluginFacade } from './plugin-api.js'
export { executeInRestrictedScope } from './restricted-evaluator.js'
export { WasmSandbox } from './wasm-runtime.js'
