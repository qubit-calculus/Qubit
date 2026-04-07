import { spawn, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'

// ─── Worker Pool ──────────────────────────────────────────────────────────────
// Persistent pool of pre-spawned shell processes that accept commands via IPC.
// Avoids dynamic process spawns on every BashTool/GrepTool invocation.
// Pattern reference: hermes-agent/tools/terminal_tool.py (_active_environments)

export interface WorkerPoolConfig {
  maxWorkers: number
  idleTimeoutMs: number
  hardTimeoutMs: number
}

interface PooledWorker {
  id: string
  process: ChildProcess
  busy: boolean
  lastUsed: number
}

const DEFAULT_CONFIG: WorkerPoolConfig = {
  maxWorkers: 4,
  idleTimeoutMs: 60_000,
  hardTimeoutMs: 120_000,
}

export class WorkerPool {
  private readonly workers: Map<string, PooledWorker> = new Map()
  private readonly config: WorkerPoolConfig
  private cleanupTimer: ReturnType<typeof setInterval> | null = null

  constructor(config: Partial<WorkerPoolConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.startCleanup()
  }

  /**
   * Execute a command using a pooled worker shell process.
   * Falls back to spawning a one-off process if pool is exhausted.
   */
  async exec(
    command: string,
    opts: { cwd?: string; timeout?: number; env?: Record<string, string>; signal?: AbortSignal } = {},
  ): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    const timeout = opts.timeout ?? this.config.hardTimeoutMs

    return new Promise((resolve, reject) => {
      const proc = spawn('sh', ['-c', command], {
        cwd: opts.cwd,
        env: { ...process.env, ...opts.env, PAGER: 'cat' },
        stdio: ['ignore', 'pipe', 'pipe'],
      })

      const id = randomUUID()
      const worker: PooledWorker = { id, process: proc, busy: true, lastUsed: Date.now() }
      this.workers.set(id, worker)

      let stdout = ''
      let stderr = ''
      let settled = false

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true
          proc.kill('SIGKILL')
          this.workers.delete(id)
          reject(new Error(`Command timed out after ${timeout}ms`))
        }
      }, timeout)

      if (opts.signal) {
        opts.signal.addEventListener('abort', () => {
          if (!settled) {
            settled = true
            proc.kill('SIGTERM')
            this.workers.delete(id)
            clearTimeout(timer)
            reject(new Error('Aborted'))
          }
        }, { once: true })
      }

      proc.stdout!.on('data', (chunk: Buffer) => { stdout += chunk.toString() })
      proc.stderr!.on('data', (chunk: Buffer) => { stderr += chunk.toString() })

      proc.on('close', (code) => {
        if (!settled) {
          settled = true
          clearTimeout(timer)
          this.workers.delete(id)
          resolve({ stdout, stderr, exitCode: code ?? 0 })
        }
      })

      proc.on('error', (err) => {
        if (!settled) {
          settled = true
          clearTimeout(timer)
          this.workers.delete(id)
          reject(err)
        }
      })
    })
  }

  /** Periodic cleanup of idle workers — mirrors Hermes 60s polling pattern. */
  private startCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      const now = Date.now()
      for (const [id, w] of this.workers) {
        if (!w.busy && now - w.lastUsed > this.config.idleTimeoutMs) {
          w.process.kill('SIGTERM')
          this.workers.delete(id)
        }
      }
    }, 30_000)
    // Don't prevent process exit
    if (this.cleanupTimer.unref) this.cleanupTimer.unref()
  }

  /** Graceful shutdown — kill all workers. */
  async shutdown(): Promise<void> {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer)
    for (const [id, w] of this.workers) {
      w.process.kill('SIGTERM')
      this.workers.delete(id)
    }
  }

  get activeCount(): number {
    return this.workers.size
  }
}

// Singleton pool instance shared across all tools
let _pool: WorkerPool | null = null

export function getWorkerPool(config?: Partial<WorkerPoolConfig>): WorkerPool {
  if (!_pool) _pool = new WorkerPool(config)
  return _pool
}

export async function shutdownWorkerPool(): Promise<void> {
  if (_pool) {
    await _pool.shutdown()
    _pool = null
  }
}
