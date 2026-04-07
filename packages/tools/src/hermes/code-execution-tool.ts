/**
 * Code Execution Tool — Sandboxed script execution.
 *
 * Transcribed from srcodes/hermes-agent/tools/code_execution_tool.py.
 * Runs Python or JavaScript code in an isolated subprocess with resource limits.
 * Allowed tools are exposed via RPC stubs so scripts can call Qubit tools.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import { randomUUID } from 'node:crypto'

// ── Constants (from hermes code_execution_tool.py) ─────────────────────────

const DEFAULT_TIMEOUT_MS = 300_000 // 5 minutes
const MAX_STDOUT_BYTES = 50_000
const MAX_STDERR_BYTES = 10_000

/** Tools allowed inside the sandbox (from Python SANDBOX_ALLOWED_TOOLS). */
const SANDBOX_ALLOWED_TOOLS = new Set([
  'web_search', 'web_extract', 'read_file', 'write_file',
  'search_files', 'patch', 'terminal',
])

// ── Schema ─────────────────────────────────────────────────────────────────

const codeExecutionSchema = z.object({
  code: z.string().describe('The script source code to execute'),
  language: z.enum(['python', 'javascript', 'typescript']).default('python')
    .describe('Script language'),
  timeout: z.number().optional().describe('Execution timeout in milliseconds'),
  workdir: z.string().optional().describe('Working directory for execution'),
})

// ── Code Execution Tool ────────────────────────────────────────────────────

export class CodeExecutionTool extends BaseTool<typeof codeExecutionSchema> {
  readonly name = 'execute_code'
  readonly description = `Execute a script in a sandboxed subprocess.
Supports Python, JavaScript, and TypeScript.

The script runs in an isolated process with resource limits:
- Timeout: 5 minutes (configurable)
- stdout capped at 50KB, stderr at 10KB
- Limited tool access via RPC stubs

Only stdout is returned. Use print() or console.log() for output.
Scripts can call a subset of Qubit tools via the provided stubs.

Use this for:
- Multi-step data processing
- Complex calculations or transformations
- Batch operations that would flood the context window
- Tasks requiring loops, conditionals, or error handling`
  readonly inputSchema = codeExecutionSchema
  readonly permission = 'default' as const

  /**
   * Hook for actual code execution — wired by CLI/gateway.
   * Override to provide subprocess spawning with sandboxing.
   */
  onExecute?: (opts: {
    code: string
    language: string
    timeout: number
    workdir?: string
    executionId: string
    signal?: AbortSignal
  }) => Promise<{ stdout: string; stderr: string; exitCode: number }>

  async execute(
    input: z.infer<typeof codeExecutionSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    if (!input.code.trim()) {
      return this.err('Code cannot be empty')
    }

    if (!this.onExecute) {
      return this.err(
        'Code execution backend not configured. Wire onExecute in the CLI or gateway.',
      )
    }

    const timeout = input.timeout ?? DEFAULT_TIMEOUT_MS
    const executionId = randomUUID()

    this.reportProgress(`Executing ${input.language} script (timeout: ${timeout / 1000}s)`)

    try {
      const result = await this.onExecute({
        code: input.code,
        language: input.language,
        timeout,
        workdir: input.workdir,
        executionId,
        signal: context.signal,
      })

      const stdout = result.stdout.slice(0, MAX_STDOUT_BYTES)
      const stderr = result.stderr.slice(0, MAX_STDERR_BYTES)

      if (result.exitCode !== 0) {
        const errMsg = stderr || `Process exited with code ${result.exitCode}`
        return this.err(`Script failed (exit ${result.exitCode}):\n${errMsg}`)
      }

      const parts: string[] = []
      if (stdout) parts.push(stdout)
      if (stderr) parts.push(`[stderr]\n${stderr}`)
      if (parts.length === 0) parts.push('(no output)')

      return this.ok(parts.join('\n\n'))
    } catch (err) {
      return this.err(`Execution failed: ${String(err)}`)
    }
  }
}
