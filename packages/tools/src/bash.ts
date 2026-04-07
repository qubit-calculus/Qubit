import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import { getWorkerPool } from './worker-pool.js'

// ─── BashTool ─────────────────────────────────────────────────────────────────
// Executes shell commands via persistent worker pool to avoid per-invocation
// process spawning overhead. Falls back cleanly on pool exhaustion.
// Ported from claude-code-main/src/tools/

const bashSchema = z.object({
  command: z.string().describe('The shell command to execute'),
  timeout: z.number().optional().default(120_000).describe('Timeout in milliseconds'),
  cwd: z.string().optional().describe('Working directory (defaults to workspace root)'),
})

export class BashTool extends BaseTool<typeof bashSchema> {
  readonly name = 'bash'
  readonly description = `Execute a shell command and return its output.
  - For long-running processes, use the \`timeout\` parameter.
  - Commands run in the workspace root by default.
  - Prefer single commands over shell scripts when possible.
  - Interactive commands requiring stdin are not supported.`
  readonly inputSchema = bashSchema
  readonly permission = 'default' as const
  readonly readonly = false

  async execute(input: z.infer<typeof bashSchema>, context: ToolExecutionContext): Promise<ToolResult> {
    const cwd = input.cwd ?? context.workspaceRoot
    this.reportProgress(`Running: ${input.command.slice(0, 80)}${input.command.length > 80 ? '…' : ''}`)

    try {
      const pool = getWorkerPool()
      const result = await pool.exec(input.command, {
        cwd,
        timeout: input.timeout,
        signal: context.signal,
      })

      const output = [result.stdout, result.stderr].filter(Boolean).join('\n')

      if (result.exitCode !== 0) {
        return this.err(`Command failed with exit code ${result.exitCode}:\n${output}`)
      }

      return this.ok(output || '(no output)')
    } catch (err) {
      const msg = String(err)
      if (msg.includes('timed out')) {
        return this.err(`Command timed out after ${input.timeout}ms`)
      }
      return this.err(msg)
    }
  }
}
