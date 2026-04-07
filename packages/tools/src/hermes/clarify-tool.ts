/**
 * Clarify Tool — Interactive question/answer for ambiguous requests.
 *
 * Ported from srcodes/hermes-agent/tools/clarify_tool.py.
 * Asks the user clarifying questions before proceeding with complex tasks.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

const clarifySchema = z.object({
  question: z.string().describe('The clarifying question to ask the user'),
  options: z.array(z.string()).optional()
    .describe('Optional list of suggested answers (user can still free-text)'),
  context: z.string().optional()
    .describe('Brief explanation of why this clarification is needed'),
})

export class ClarifyTool extends BaseTool<typeof clarifySchema> {
  readonly name = 'clarify'
  readonly description = `Ask the user a clarifying question before proceeding.
Use when the request is ambiguous or when you need to choose between multiple valid approaches.
Returns the user's answer as the tool result.`
  readonly inputSchema = clarifySchema
  readonly permission = 'default' as const

  /** Injected: prompts user and returns answer */
  onAsk?: (question: string, options?: string[], context?: string) => Promise<string>

  async execute(input: z.infer<typeof clarifySchema>, _ctx: ToolExecutionContext): Promise<ToolResult> {
    if (!this.onAsk) {
      return this.err('Clarify not available in this context (no interactive session)')
    }
    const answer = await this.onAsk(input.question, input.options, input.context)
    return this.ok(answer)
  }
}
