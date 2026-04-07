/**
 * Sleep Tool — Async delay without holding a shell process.
 *
 * Ported from claude-code-main/src/tools/SleepTool/.
 * Supports interruptible sleep with abort signal.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

const sleepSchema = z.object({
  duration: z.number().min(0).max(3600).describe(
    'Duration to sleep in seconds (0-3600). The user can interrupt at any time.'
  ),
  reason: z.string().optional().describe('Why the agent is sleeping'),
})

export class SleepTool extends BaseTool<typeof sleepSchema> {
  readonly name = 'sleep'
  readonly description = `Wait for a specified duration. The user can interrupt the sleep at any time.

Use this when:
- The user tells you to sleep or rest
- You have nothing to do right now
- You're waiting for something (e.g., a build, a deployment)

Prefer this over \`bash(sleep ...)\` — it doesn't hold a shell process.
Each wake-up costs an API call, but the prompt cache expires after 5 minutes
of inactivity — balance accordingly.`
  readonly inputSchema = sleepSchema
  readonly permission = 'auto' as const
  readonly readonly = true

  async execute(
    input: z.infer<typeof sleepSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    const seconds = Math.min(input.duration, 3600)
    this.reportProgress(`Sleeping for ${seconds}s${input.reason ? `: ${input.reason}` : ''}`)

    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, seconds * 1000)

      if (context.signal) {
        const onAbort = () => {
          clearTimeout(timer)
          resolve()
        }
        context.signal.addEventListener('abort', onAbort, { once: true })
      }
    })

    return this.ok(`Slept for ${seconds} seconds.`)
  }
}
