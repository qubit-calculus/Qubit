/**
 * Debug Helpers — Per-tool JSON logging session.
 *
 * Ported from srcodes/hermes-agent/tools/debug_helpers.py.
 * When enabled via env var, records tool calls to JSON log files.
 */

import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export class DebugSession {
  readonly toolName: string
  readonly enabled: boolean
  readonly sessionId: string
  private _calls: Array<Record<string, unknown>> = []
  private _startTime: string
  private logDir: string

  constructor(toolName: string, opts: { envVar: string; logDir?: string }) {
    this.toolName = toolName
    this.enabled = (process.env[opts.envVar] ?? 'false').toLowerCase() === 'true'
    this.sessionId = this.enabled ? randomUUID() : ''
    this._startTime = this.enabled ? new Date().toISOString() : ''
    this.logDir = opts.logDir ?? './logs'

    if (this.enabled) {
      mkdirSync(this.logDir, { recursive: true })
    }
  }

  get active(): boolean { return this.enabled }

  logCall(callName: string, data: Record<string, unknown>): void {
    if (!this.enabled) return
    this._calls.push({
      timestamp: new Date().toISOString(),
      tool_name: callName,
      ...data,
    })
  }

  save(): void {
    if (!this.enabled) return
    try {
      const filename = `${this.toolName}_debug_${this.sessionId}.json`
      const payload = {
        session_id: this.sessionId,
        start_time: this._startTime,
        end_time: new Date().toISOString(),
        debug_enabled: true,
        total_calls: this._calls.length,
        tool_calls: this._calls,
      }
      writeFileSync(join(this.logDir, filename), JSON.stringify(payload, null, 2))
    } catch { /* non-fatal */ }
  }

  getSessionInfo(): Record<string, unknown> {
    if (!this.enabled) {
      return { enabled: false, session_id: null, log_path: null, total_calls: 0 }
    }
    return {
      enabled: true,
      session_id: this.sessionId,
      log_path: join(this.logDir, `${this.toolName}_debug_${this.sessionId}.json`),
      total_calls: this._calls.length,
    }
  }
}
