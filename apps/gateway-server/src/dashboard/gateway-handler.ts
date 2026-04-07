/**
 * Dashboard gateway lifecycle handler
 * Ported from srcodes/picoclaw/web/backend/api/gateway.go
 *
 * GET  /api/gateway/status     — Status of the managed gateway process
 * POST /api/gateway/start      — Start gateway
 * POST /api/gateway/stop       — Stop gateway
 * POST /api/gateway/restart    — Restart gateway
 * GET  /api/gateway/logs       — Get recent log lines
 * POST /api/gateway/logs/clear — Clear log buffer
 */

import type { GatewayStatus, GatewayStatusResponse } from './types.js'

const LOG_BUFFER_MAX = 200

export class GatewayHandler {
  private status: GatewayStatus = 'stopped'
  private pid: number | null = null
  private logBuffer: string[] = []
  private logRunId = 0
  private proc: ReturnType<typeof Bun.spawn> | null = null

  constructor(
    private readonly gatewayCommand: string[],
    private readonly onStatusChange?: (status: GatewayStatus) => void,
  ) {}

  handleStatus(): Response {
    const resp: GatewayStatusResponse = {
      gateway_status: this.status,
      gateway_start_allowed: this.status === 'stopped' || this.status === 'error',
      pid: this.pid ?? undefined,
    }
    return Response.json(resp)
  }

  async handleStart(): Promise<Response> {
    if (this.status === 'running' || this.status === 'starting') {
      return Response.json({ status: 'already_running', pid: this.pid })
    }
    try {
      this.setStatus('starting')
      this.logRunId++
      this.logBuffer = []
      this.proc = Bun.spawn(this.gatewayCommand, {
        stdout: 'pipe',
        stderr: 'pipe',
        env: { ...process.env },
      })
      this.pid = this.proc.pid
      this.streamLogs(this.proc)
      this.setStatus('running')
      return Response.json({
        status: 'started',
        pid: this.pid,
        log_run_id: this.logRunId,
      })
    } catch (err) {
      this.setStatus('error')
      return Response.json(
        { status: 'error', error: String(err) },
        { status: 500 },
      )
    }
  }

  async handleStop(): Promise<Response> {
    if (!this.proc || this.status === 'stopped') {
      return Response.json({ status: 'already_stopped' })
    }
    this.setStatus('stopped')
    this.proc.kill()
    this.proc = null
    this.pid = null
    return Response.json({ status: 'stopped' })
  }

  async handleRestart(): Promise<Response> {
    await this.handleStop()
    return this.handleStart()
  }

  handleLogs(request: Request): Response {
    const url = new URL(request.url)
    const offset = parseInt(url.searchParams.get('log_offset') ?? '0', 10)
    const runId = parseInt(
      url.searchParams.get('log_run_id') ?? String(this.logRunId),
      10,
    )
    if (runId !== this.logRunId) {
      return Response.json({ logs: [], log_total: 0, log_run_id: this.logRunId })
    }
    const lines = this.logBuffer.slice(Math.max(0, offset))
    return Response.json({
      logs: lines,
      log_total: this.logBuffer.length,
      log_run_id: this.logRunId,
    })
  }

  handleClearLogs(): Response {
    this.logBuffer = []
    this.logRunId++
    return Response.json({ status: 'ok', log_run_id: this.logRunId })
  }

  private setStatus(status: GatewayStatus) {
    this.status = status
    this.onStatusChange?.(status)
  }

  private streamLogs(proc: ReturnType<typeof Bun.spawn>) {
    const pipe = async (stream: ReadableStream<Uint8Array> | null) => {
      if (!stream) return
      const reader = stream.getReader()
      const decoder = new TextDecoder()
      let partial = ''
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          partial += decoder.decode(value, { stream: true })
          const lines = partial.split('\n')
          partial = lines.pop() ?? ''
          for (const line of lines) {
            this.logBuffer.push(line)
            if (this.logBuffer.length > LOG_BUFFER_MAX) this.logBuffer.shift()
          }
        }
        if (partial) this.logBuffer.push(partial)
      } catch { /* process exited */ }
    }
    pipe(proc.stdout as ReadableStream<Uint8Array>)
    pipe(proc.stderr as ReadableStream<Uint8Array>)
  }

  shutdown() {
    if (this.proc) {
      this.proc.kill()
      this.proc = null
      this.pid = null
      this.status = 'stopped'
    }
  }
}
