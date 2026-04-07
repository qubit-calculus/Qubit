/**
 * WASM Plugin Sandbox — Type Definitions
 *
 * Defines the typed contracts for the plugin sandbox system:
 * OpaqueHandle (branded), PluginManifest, SandboxConfig, SandboxResult.
 *
 * Security model: deny-by-default permissions ported from Qubit's
 * tool-policy.ts (259 lines — SandboxToolPolicy, isToolAllowed()).
 * Ref: srcodes/openclaw/src/agents/sandbox/types.ts (111 lines — SandboxConfig, SandboxContext)
 * Ref: srcodes/openclaw/src/agents/sandbox/tool-policy.ts (259 lines — deny-by-default model)
 * Ref: srcodes/openclaw/src/agents/sandbox/constants.ts (55 lines — DEFAULT_TOOL_ALLOW/DENY)
 */

// ─── Opaque Handle ──────────────────────────────────────────────────────────
// Branded type: plugin sees only ID + type, never the underlying data.
// Handle IDs are random UUIDs — cannot be guessed or spoofed.
export type OpaqueHandle = {
  readonly _brand: 'OpaqueHandle'
  readonly id: string
  readonly type: string
}

// ─── Plugin Permission ──────────────────────────────────────────────────────
// Deny-by-default: only explicitly granted permissions are available.
// Ref: srcodes/openclaw/src/agents/sandbox/tool-policy.ts isToolAllowed()
export type PluginPermission =
  | 'tool:read'
  | 'tool:write'
  | 'memory:read'
  | 'network:none'

// ─── Plugin Manifest ────────────────────────────────────────────────────────
// Declares what the plugin is and what it needs.
export interface PluginManifest {
  readonly name: string
  readonly version: string
  readonly description: string
  readonly permissions: readonly PluginPermission[]
  readonly entrypoint: string
}

// ─── Sandbox Configuration ──────────────────────────────────────────────────
// Resource limits enforced at runtime. Defaults chosen for safety.
// Ref: srcodes/openclaw/src/agents/sandbox/config.ts (280 lines — config resolution chain)
export interface SandboxConfig {
  /** Max WASM memory in megabytes (default: 64) */
  readonly memoryLimitMB: number
  /** Max CPU time in milliseconds (default: 5000) */
  readonly cpuTimeLimitMs: number
  /** Permissions granted to the plugin (default: []) */
  readonly allowedPermissions: readonly PluginPermission[]
  /** Max output size in bytes (default: 1MB) */
  readonly maxOutputBytes: number
}

/** Safe defaults — restrictive by design */
export const DEFAULT_SANDBOX_CONFIG: SandboxConfig = {
  memoryLimitMB: 64,
  cpuTimeLimitMs: 5000,
  allowedPermissions: [],
  maxOutputBytes: 1_048_576, // 1 MB
}

// ─── Sandbox Result ─────────────────────────────────────────────────────────
// Returned after plugin execution with resource metrics.
export interface SandboxResult {
  readonly success: boolean
  readonly output: string
  readonly error?: string
  readonly memoryUsedBytes: number
  readonly cpuTimeMs: number
  readonly handles: readonly OpaqueHandle[]
}
