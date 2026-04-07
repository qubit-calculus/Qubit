/**
 * Process Registry — In-memory tracked background processes.
 *
 * Ported from srcodes/hermes-agent/tools/process_registry.py.
 * Tracks background processes with output buffering (200KB rolling),
 * status polling, blocking wait, kill, and crash recovery via JSON checkpoint.
 */

import { join } from 'node:path'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { stripAnsi } from './ansi-strip.js'

const MAX_OUTPUT_CHARS = 200_000
const FINISHED_TTL_MS = 30 * 60 * 1000  // 30 minutes
const MAX_PROCESSES = 64

export interface ProcessInfo {
  id: string
  command: string
  taskId: string
  sessionKey: string
  pid: number | null
  cwd: string | null
  startedAt: number
  exited: boolean
  exitCode: number | null
  output: string
}

interface CheckpointEntry {
  id: string
  command: string
  taskId: string
  sessionKey: string
  pid: number | null
  cwd: string | null
  startedAt: number
}

class ProcessSession {
  readonly id: string
  readonly command: string
  readonly taskId: string
  readonly sessionKey: string
  pid: number | null = null
  process: ReturnType<typeof Bun.spawn> | null = null
  cwd: string | null = null
  startedAt: number
  exited = false
  exitCode: number | null = null
  private _output = ''

  constructor(opts: { id: string; command: string; taskId?: string; sessionKey?: string; cwd?: string }) {
    this.id = opts.id
    this.command = opts.command
    this.taskId = opts.taskId ?? ''
    this.sessionKey = opts.sessionKey ?? ''
    this.cwd = opts.cwd ?? null
    this.startedAt = Date.now()
  }

  get output(): string { return this._output }

  appendOutput(chunk: string): void {
    const clean = stripAnsi(chunk)
    this._output += clean
    if (this._output.length > MAX_OUTPUT_CHARS) {
      this._output = this._output.slice(-MAX_OUTPUT_CHARS)
    }
  }

  toInfo(): ProcessInfo {
    return {
      id: this.id,
      command: this.command,
      taskId: this.taskId,
      sessionKey: this.sessionKey,
      pid: this.pid,
      cwd: this.cwd,
      startedAt: this.startedAt,
      exited: this.exited,
      exitCode: this.exitCode,
      output: this._output,
    }
  }
}

export class ProcessRegistry {
  private readonly sessions = new Map<string, ProcessSession>()
  private readonly checkpointPath: string

  constructor(baseDir?: string) {
    const qubitHome = baseDir ?? process.env.QUBIT_HOME ?? join(homedir(), '.qubit')
    this.checkpointPath = join(qubitHome, 'processes.json')
  }

  /** Spawn a background process and track it. */
  async spawn(command: string, opts?: {
    taskId?: string
    sessionKey?: string
    cwd?: string
    env?: Record<string, string>
  }): Promise<ProcessInfo> {
    this._pruneFinished()
    if (this.sessions.size >= MAX_PROCESSES) {
      this._evictOldest()
    }

    const id = `proc_${randomUUID().replace(/-/g, '').slice(0, 12)}`
    const session = new ProcessSession({
      id,
      command,
      taskId: opts?.taskId,
      sessionKey: opts?.sessionKey,
      cwd: opts?.cwd,
    })

    const proc = Bun.spawn(['sh', '-c', command], {
      cwd: opts?.cwd ?? undefined,
      env: { ...process.env, ...(opts?.env ?? {}) },
      stdout: 'pipe',
      stderr: 'pipe',
    })

    session.process = proc
    session.pid = proc.pid
    this.sessions.set(id, session)

    // Read stdout/stderr in background
    this._pipeOutput(session, proc)
    this._saveCheckpoint()

    return session.toInfo()
  }

  /** Poll process status. */
  poll(processId: string): ProcessInfo | null {
    const session = this.sessions.get(processId)
    if (!session) return null
    this._checkExited(session)
    return session.toInfo()
  }

  /** Block until process exits or timeout. */
  async wait(processId: string, timeoutMs = 300_000): Promise<ProcessInfo | null> {
    const session = this.sessions.get(processId)
    if (!session || !session.process) return session?.toInfo() ?? null

    const deadline = Date.now() + timeoutMs
    while (!session.exited && Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 250))
      this._checkExited(session)
    }
    return session.toInfo()
  }

  /** Kill a tracked process. */
  kill(processId: string): boolean {
    const session = this.sessions.get(processId)
    if (!session || session.exited) return false
    try {
      session.process?.kill()
      session.exited = true
      session.exitCode = -1
      this._saveCheckpoint()
      return true
    } catch {
      return false
    }
  }

  /** List all tracked processes. */
  list(sessionKey?: string): ProcessInfo[] {
    this._pruneFinished()
    const entries = [...this.sessions.values()]
    const filtered = sessionKey ? entries.filter(s => s.sessionKey === sessionKey) : entries
    return filtered.map(s => { this._checkExited(s); return s.toInfo() })
  }

  /** Load crash recovery checkpoint. */
  loadCheckpoint(): void {
    try {
      if (!existsSync(this.checkpointPath)) return
      const data: CheckpointEntry[] = JSON.parse(readFileSync(this.checkpointPath, 'utf-8'))
      for (const entry of data) {
        if (this.sessions.has(entry.id)) continue
        const session = new ProcessSession(entry)
        session.startedAt = entry.startedAt
        session.pid = entry.pid
        session.exited = true  // Detached (recovered)
        session.exitCode = null
        this.sessions.set(entry.id, session)
      }
    } catch { /* checkpoint corrupted or missing */ }
  }

  private _checkExited(session: ProcessSession): void {
    if (session.exited || !session.process) return
    const exitCode = session.process.exitCode
    if (exitCode !== null) {
      session.exited = true
      session.exitCode = exitCode
      this._saveCheckpoint()
    }
  }

  private async _pipeOutput(session: ProcessSession, proc: ReturnType<typeof Bun.spawn>): Promise<void> {
    const readStream = async (stream: ReadableStream<Uint8Array> | null) => {
      if (!stream) return
      const reader = stream.getReader()
      const decoder = new TextDecoder()
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          session.appendOutput(decoder.decode(value, { stream: true }))
        }
      } catch { /* stream ended */ }
    }
    await Promise.all([readStream(proc.stdout), readStream(proc.stderr)])
    this._checkExited(session)
  }

  private _pruneFinished(): void {
    const now = Date.now()
    for (const [id, session] of this.sessions) {
      if (session.exited && (now - session.startedAt) > FINISHED_TTL_MS) {
        this.sessions.delete(id)
      }
    }
  }

  private _evictOldest(): void {
    let oldest: ProcessSession | null = null
    for (const session of this.sessions.values()) {
      if (session.exited && (!oldest || session.startedAt < oldest.startedAt)) {
        oldest = session
      }
    }
    if (oldest) this.sessions.delete(oldest.id)
  }

  private _saveCheckpoint(): void {
    try {
      const dir = join(this.checkpointPath, '..')
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
      const entries: CheckpointEntry[] = [...this.sessions.values()]
        .filter(s => !s.exited)
        .map(s => ({
          id: s.id, command: s.command, taskId: s.taskId,
          sessionKey: s.sessionKey, pid: s.pid, cwd: s.cwd, startedAt: s.startedAt,
        }))
      writeFileSync(this.checkpointPath, JSON.stringify(entries, null, 2))
    } catch { /* checkpoint write failed — non-fatal */ }
  }
}

/** Singleton process registry. */
let _instance: ProcessRegistry | null = null
export function getProcessRegistry(): ProcessRegistry {
  if (!_instance) {
    _instance = new ProcessRegistry()
    _instance.loadCheckpoint()
  }
  return _instance
}
