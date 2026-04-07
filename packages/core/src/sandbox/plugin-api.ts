/**
 * PluginAPI — The ONLY interface exposed to sandboxed plugins.
 *
 * Plugins interact with Qubit exclusively through this frozen API.
 * No process.env, no require/import, no fs/network access.
 *
 * Security model ported from Qubit sandbox patterns:
 * Ref: srcodes/openclaw/src/agents/sandbox/tool-policy.ts (259 lines — permission checks)
 * Ref: srcodes/openclaw/src/agents/sandbox/fs-bridge.ts (337 lines — filtered access, adapted to opaque handles)
 * Ref: srcodes/openclaw/src/agents/sandbox/validate-sandbox-security.ts (403 lines — pre-execution validation)
 * Ref: srcodes/openclaw/src/agents/sandbox/sanitize-env-vars.ts (110 lines — no env vars exposed at all)
 */

import type { OpaqueHandle, PluginPermission } from './types.js'

const MAX_LOG_LENGTH = 1000
const MAX_OUTPUT_BYTES = 1_048_576 // 1 MB default

export class PluginAPI {
  private readonly allowedPermissions: ReadonlySet<PluginPermission>
  private readonly handleStore: Map<string, unknown>
  private readonly maxOutputBytes: number
  private readonly logs: string[] = []
  private result: string | undefined = undefined

  constructor(
    allowedPermissions: readonly PluginPermission[],
    handleStore: Map<string, unknown>,
    maxOutputBytes: number = MAX_OUTPUT_BYTES,
  ) {
    this.allowedPermissions = new Set(allowedPermissions)
    this.handleStore = handleStore
    this.maxOutputBytes = maxOutputBytes
  }

  /**
   * Retrieve the text representation of a tool result via its opaque handle.
   * Requires 'tool:read' permission — denied by default.
   * Ref: srcodes/openclaw/src/agents/sandbox/tool-policy.ts isToolAllowed()
   */
  getToolResult(handle: OpaqueHandle): string {
    if (!this.allowedPermissions.has('tool:read')) {
      throw new Error('Permission denied: tool:read not granted')
    }
    if (!handle || handle._brand !== 'OpaqueHandle') {
      throw new Error('Invalid handle: not an OpaqueHandle')
    }
    const data = this.handleStore.get(handle.id)
    if (data === undefined) {
      throw new Error(`Handle not found: ${handle.id}`)
    }
    return String(data)
  }

  /**
   * Safe logging — sanitized and length-capped.
   * Strips control characters, enforces MAX_LOG_LENGTH.
   */
  log(message: string): void {
    const sanitized = String(message)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .slice(0, MAX_LOG_LENGTH)
    this.logs.push(sanitized)
  }

  /**
   * Plugin returns its final output. Capped at maxOutputBytes.
   * Only the last call takes effect.
   */
  returnResult(data: string): void {
    const str = String(data)
    if (str.length > this.maxOutputBytes) {
      throw new Error(
        `Output exceeds limit: ${str.length} > ${this.maxOutputBytes} bytes`,
      )
    }
    this.result = str
  }

  /** Read collected logs (used by sandbox runtime, not exposed to plugins) */
  getLogs(): readonly string[] {
    return this.logs
  }

  /** Read the result (used by sandbox runtime, not exposed to plugins) */
  getResult(): string | undefined {
    return this.result
  }
}

/** The frozen facade type exposed to plugin code — only safe methods */
export type PluginAPIFacade = {
  readonly getToolResult: (handle: OpaqueHandle) => string
  readonly log: (message: string) => void
  readonly returnResult: (data: string) => void
}

/**
 * Factory: creates a PluginAPI with a frozen facade for plugin-facing methods.
 * The facade is Object.freeze'd — plugins cannot modify or extend it.
 * The underlying PluginAPI retains internal mutability for state tracking.
 * Ref: srcodes/openclaw/src/agents/sandbox/validate-sandbox-security.ts (security validation)
 */
export function createPluginAPI(
  permissions: readonly PluginPermission[],
  handleStore: Map<string, unknown>,
  maxOutputBytes?: number,
): PluginAPI {
  return new PluginAPI(permissions, handleStore, maxOutputBytes)
}

/**
 * Build a frozen facade exposing only plugin-safe methods.
 * Used by WasmSandbox to inject into the restricted scope.
 */
export function buildPluginFacade(api: PluginAPI): PluginAPIFacade {
  return Object.freeze({
    getToolResult: (handle: OpaqueHandle) => api.getToolResult(handle),
    log: (message: string) => api.log(message),
    returnResult: (data: string) => api.returnResult(data),
  })
}
