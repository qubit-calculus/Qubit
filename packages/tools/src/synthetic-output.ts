/**
 * Synthetic Output Tool — Produce structured output without executing tools.
 *
 * Useful for non-streaming contexts where the agent needs to produce
 * formatted results for display or downstream processing.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

const syntheticOutputSchema = z.object({
  format: z.enum(['text', 'json', 'markdown', 'csv', 'html']).default('text')
    .describe('Output format'),
  content: z.string().describe('The content to emit'),
  label: z.string().optional().describe('Label for the output block'),
  metadata: z.record(z.unknown()).optional().describe('Arbitrary metadata attached to the output'),
})

export class SyntheticOutputTool extends BaseTool<typeof syntheticOutputSchema> {
  readonly name = 'synthetic_output'
  readonly description = `Produce structured output in the specified format.
Use this when you need to emit a formatted result (JSON, markdown table, CSV, etc.)
that will be captured by the orchestrator for display or downstream processing.

This is especially useful in:
- Non-streaming contexts (batch, cron, API)
- Pipeline stages that consume structured output
- Multi-agent setups where the parent reads the child's output`
  readonly inputSchema = syntheticOutputSchema
  readonly permission = 'auto' as const
  readonly readonly = true

  async execute(
    input: z.infer<typeof syntheticOutputSchema>,
    _context: ToolExecutionContext,
  ): Promise<ToolResult> {
    // Validate JSON if format is json
    if (input.format === 'json') {
      try {
        JSON.parse(input.content)
      } catch {
        return this.err('Content is not valid JSON')
      }
    }

    return this.ok(input.content)
  }
}
