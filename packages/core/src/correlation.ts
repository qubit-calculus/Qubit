import { randomUUID } from 'node:crypto'
import { appendFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { homedir, tmpdir } from 'node:os'

// ─── Correlation IDs & Log Bifurcation ────────────────────────────────────────
// Stateless UUID generators attaching deterministic correlation IDs uniting
// local .tmp logs to long-term sanitized sequences.
// Reference: claude-code-main/src/remote/SessionsWebSocket.ts — request_id: randomUUID()
//
// WARNING: Regex sanitization is MVP-only, not compliance-grade.
// Post-v1, replace with AST-based or allowlist-only field sanitization.

export function generateCorrelationId(): string {
  return randomUUID()
}

// Patterns that indicate secrets — stripped from sanitized logs
const SANITIZE_PATTERNS = [
  /sk-[a-zA-Z0-9_-]{20,}/g,                         // OpenAI/Anthropic keys
  /xai-[a-zA-Z0-9_-]{20,}/g,                         // xAI keys
  /Bearer\s+[a-zA-Z0-9._\-/+=]{20,}/g,               // Bearer tokens
  /ANTHROPIC_API_KEY=[^\s]*/g,                         // Env var leaks
  /OPENAI_API_KEY=[^\s]*/g,
  /[A-Za-z0-9+/]{100,}={0,2}/g,                       // Base64 blobs > 100 chars
  /-----BEGIN [A-Z ]+-----[\s\S]*?-----END [A-Z ]+-----/g, // PEM blocks
]

function sanitize(text: string): string {
  let result = text
  for (const pattern of SANITIZE_PATTERNS) {
    result = result.replace(pattern, '[REDACTED]')
  }
  return result
}

export class CorrelatedLogger {
  readonly correlationId: string
  private readonly rawLogPath: string
  private readonly sanitizedLogPath: string
  private initialized = false

  constructor(correlationId?: string) {
    this.correlationId = correlationId ?? generateCorrelationId()
    this.rawLogPath = join(tmpdir(), `.qubit`, `qubit-${this.correlationId}.log`)
    this.sanitizedLogPath = join(homedir(), '.qubit', 'logs', `${this.correlationId}.jsonl`)
  }

  private async ensureDirs(): Promise<void> {
    if (this.initialized) return
    await mkdir(join(tmpdir(), '.qubit'), { recursive: true })
    await mkdir(join(homedir(), '.qubit', 'logs'), { recursive: true })
    this.initialized = true
  }

  /**
   * Log an entry to both raw and sanitized log files.
   * Raw: full content including secrets (ephemeral, in /tmp)
   * Sanitized: stripped of secrets (persistent, in ~/.qubit/logs/)
   */
  async log(level: 'info' | 'warn' | 'error', message: string, meta?: Record<string, unknown>): Promise<void> {
    await this.ensureDirs()

    const entry = {
      ts: new Date().toISOString(),
      cid: this.correlationId,
      level,
      message,
      ...(meta ? { meta } : {}),
    }

    // Raw ephemeral log — full fidelity
    const rawLine = JSON.stringify(entry) + '\n'
    await appendFile(this.rawLogPath, rawLine)

    // Sanitized long-term log — secrets stripped
    const sanitizedEntry = {
      ...entry,
      message: sanitize(entry.message),
      ...(meta ? { meta: JSON.parse(sanitize(JSON.stringify(meta))) } : {}),
    }
    await appendFile(this.sanitizedLogPath, JSON.stringify(sanitizedEntry) + '\n')
  }

  /** Convenience: log info level */
  async info(message: string, meta?: Record<string, unknown>): Promise<void> {
    return this.log('info', message, meta)
  }

  /** Convenience: log warn level */
  async warn(message: string, meta?: Record<string, unknown>): Promise<void> {
    return this.log('warn', message, meta)
  }

  /** Convenience: log error level */
  async error(message: string, meta?: Record<string, unknown>): Promise<void> {
    return this.log('error', message, meta)
  }

  get paths() {
    return { raw: this.rawLogPath, sanitized: this.sanitizedLogPath }
  }
}
