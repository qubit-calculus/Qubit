/**
 * WasmSandbox — Secure execution environment for plugin code.
 *
 * Ref: srcodes/openclaw/src/agents/sandbox/validate-sandbox-security.ts (403 lines)
 * Ref: srcodes/openclaw/src/agents/sandbox/config.ts (280 lines)
 * Ref: srcodes/openclaw/src/agents/sandbox/registry.ts (206 lines — lifecycle via AbortController)
 * Ref: srcodes/openclaw/src/agents/sandbox/context.ts (246 lines)
 * Ref: srcodes/openclaw/src/agents/sandbox/sanitize-env-vars.ts (110 lines — zero env exposure)
 */

import { randomUUID } from 'node:crypto'

import { buildPluginFacade, createPluginAPI, PluginAPI } from './plugin-api.js'
import { executeInRestrictedScope } from './restricted-evaluator.js'
import type {
  OpaqueHandle,
  PluginManifest,
  SandboxConfig,
  SandboxResult,
} from './types.js'
import { DEFAULT_SANDBOX_CONFIG } from './types.js'

export class WasmSandbox {
  private readonly config: SandboxConfig
  private readonly handleStore = new Map<string, unknown>()

  constructor(config: Partial<SandboxConfig> = {}) {
    this.config = { ...DEFAULT_SANDBOX_CONFIG, ...config }
  }

  /** Create an opaque handle. UUID-based, data stays in private handleStore. */
  createHandle(data: unknown, type: string): OpaqueHandle {
    const id = randomUUID()
    this.handleStore.set(id, data)
    return { _brand: 'OpaqueHandle' as const, id, type }
  }

  /** Execute raw WASM bytes. WebAssembly.Instance gets ONLY PluginAPI imports. */
  async execute(
    wasmBytes: Uint8Array,
    manifest: PluginManifest,
    inputHandles: OpaqueHandle[] = [],
  ): Promise<SandboxResult> {
    const api = this.buildPluginAPI(manifest)
    const startTime = performance.now()
    try {
      const memUsed = await this.runWithTimeout(async (signal) => {
        const maxPages = Math.ceil((this.config.memoryLimitMB * 1024 * 1024) / 65536)
        const memory = new WebAssembly.Memory({ initial: 1, maximum: maxPages })
        const importObject = this.buildWasmImports(api, memory)
        const module = await WebAssembly.compile(wasmBytes)
        const instance = new WebAssembly.Instance(module, importObject)
        const entry = instance.exports[manifest.entrypoint]
        if (typeof entry !== 'function') {
          throw new Error(`Entrypoint '${manifest.entrypoint}' is not a function`)
        }
        if (signal.aborted) throw new Error('CPU time limit exceeded')
        entry()
        return memory.buffer.byteLength
      })
      return this.toResult(api, startTime, memUsed, inputHandles, true)
    } catch (err) {
      return this.toResult(api, startTime, 0, inputHandles, false, err)
    }
  }

  /**
   * Execute JS code in a restricted evaluator with PluginAPI as the only global.
   * NOTE: QuickJS-WASM replaces this in Phase 5 for real isolation.
   */
  async executeScript(
    code: string,
    manifest: PluginManifest,
    inputHandles: OpaqueHandle[] = [],
  ): Promise<SandboxResult> {
    const api = this.buildPluginAPI(manifest)
    const startTime = performance.now()
    try {
      await this.runWithTimeout(async (signal) => {
        if (signal.aborted) throw new Error('CPU time limit exceeded')
        executeInRestrictedScope(code, buildPluginFacade(api))
      })
      return this.toResult(api, startTime, 0, inputHandles, true)
    } catch (err) {
      return this.toResult(api, startTime, 0, inputHandles, false, err)
    }
  }

  private buildPluginAPI(manifest: PluginManifest): PluginAPI {
    const effective = manifest.permissions.filter((p) =>
      this.config.allowedPermissions.includes(p),
    )
    return createPluginAPI(effective, this.handleStore, this.config.maxOutputBytes)
  }

  private buildWasmImports(api: PluginAPI, memory: WebAssembly.Memory): WebAssembly.Imports {
    return {
      env: {
        memory,
        log: (ptr: number, len: number) => {
          api.log(new TextDecoder().decode(new Uint8Array(memory.buffer, ptr, len)))
        },
        returnResult: (ptr: number, len: number) => {
          api.returnResult(new TextDecoder().decode(new Uint8Array(memory.buffer, ptr, len)))
        },
      },
    }
  }

  private async runWithTimeout<T>(fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.config.cpuTimeLimitMs)
    try {
      return await fn(controller.signal)
    } finally {
      clearTimeout(timer)
    }
  }

  private toResult(
    api: PluginAPI,
    startTime: number,
    memoryUsed: number,
    handles: OpaqueHandle[],
    success: boolean,
    err?: unknown,
  ): SandboxResult {
    return {
      success,
      output: api.getResult() ?? '',
      ...(err ? { error: err instanceof Error ? err.message : String(err) } : {}),
      memoryUsedBytes: memoryUsed,
      cpuTimeMs: performance.now() - startTime,
      handles,
    }
  }
}
