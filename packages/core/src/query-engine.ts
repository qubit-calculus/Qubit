import type {
  QueryOptions,
  Message,
  ContentBlock,
  ToolUseBlock,
  ToolResult,
  UsageStats,
  Tool,
  ToolExecutionContext,
} from './types/index.js'
import { CostTracker } from './cost-tracker.js'
import { ToolRegistry } from './tool.js'
import { PermissionManager } from './permission.js'

// ─── QueryEngine ──────────────────────────────────────────────────────────────
// Core LLM query loop. Handles streaming, tool-call loops, retries, and cost.
// Inspired by claude-code-main/src/QueryEngine.ts — provider-agnostic.

export interface QueryEngineOptions {
  tools?: ToolRegistry
  permissions?: PermissionManager
  costTracker?: CostTracker
  maxRetries?: number
  maxToolCallRounds?: number
}

export interface ProviderAdapter {
  name: string
  query(options: QueryOptions): AsyncGenerator<StreamChunk>
}

export type StreamChunk =
  | { type: 'text'; delta: string }
  | { type: 'tool_use'; id: string; name: string; inputJson: string }
  | { type: 'usage'; data: UsageStats }
  | { type: 'error'; message: string; retryable?: boolean }
  | { type: 'done' }

export class QueryEngine {
  private readonly tools: ToolRegistry
  private readonly permissions: PermissionManager
  private readonly costTracker: CostTracker
  private readonly maxRetries: number
  private readonly maxToolCallRounds: number

  constructor(
    private readonly provider: ProviderAdapter,
    opts: QueryEngineOptions = {},
  ) {
    this.tools = opts.tools ?? new ToolRegistry()
    this.permissions = opts.permissions ?? PermissionManager.default()
    this.costTracker = opts.costTracker ?? new CostTracker()
    this.maxRetries = opts.maxRetries ?? 3
    this.maxToolCallRounds = opts.maxToolCallRounds ?? 20
  }

  /** Run a multi-turn agent loop until the model stops calling tools */
  async *run(
    options: QueryOptions,
    context: ToolExecutionContext,
  ): AsyncGenerator<StreamChunk> {
    let messages = [...options.messages]
    let rounds = 0

    while (rounds < this.maxToolCallRounds) {
      rounds++

      const pendingToolCalls: Array<{ id: string; name: string; input: Record<string, unknown> }> =
        []
      let currentText = ''

      // ── Stream the LLM response ──────────────────────────────────────────
      let retries = 0
      while (retries <= this.maxRetries) {
        try {
          const stream = this.provider.query({ ...options, messages })
          for await (const chunk of stream) {
            if (context.signal?.aborted) return

            switch (chunk.type) {
              case 'text':
                currentText += chunk.delta
                yield chunk
                break

              case 'tool_use':
                pendingToolCalls.push({
                  id: chunk.id,
                  name: chunk.name,
                  input: JSON.parse(chunk.inputJson || '{}') as Record<string, unknown>,
                })
                break

              case 'usage':
                this.costTracker.record(chunk.data, options.model)
                yield chunk
                break

              case 'error':
                if (chunk.retryable && retries < this.maxRetries) {
                  retries++
                  await sleep(1000 * retries)
                  continue
                }
                yield chunk
                return

              case 'done':
                // handled after loop
                break
            }
          }
          break // success
        } catch (err) {
          if (retries >= this.maxRetries) {
            yield { type: 'error', message: String(err) }
            return
          }
          retries++
          await sleep(1000 * retries)
        }
      }

      // ── No tool calls → we're done ────────────────────────────────────────
      if (pendingToolCalls.length === 0) {
        yield { type: 'done' }
        return
      }

      // ── Execute tool calls ────────────────────────────────────────────────
      const assistantBlocks: ContentBlock[] = []
      if (currentText) assistantBlocks.push({ type: 'text', text: currentText })

      for (const tc of pendingToolCalls) {
        assistantBlocks.push({
          type: 'tool_use',
          id: tc.id,
          name: tc.name,
          input: tc.input,
        } as ToolUseBlock)
      }

      messages.push({ role: 'assistant', content: assistantBlocks })

      const toolResultBlocks: ContentBlock[] = []

      for (const tc of pendingToolCalls) {
        const tool = this.tools.get(tc.name)
        let result: ToolResult

        if (!tool) {
          result = {
            isError: true,
            content: [{ type: 'error', text: `Unknown tool: ${tc.name}` }],
          }
        } else {
          // Check permissions
          const perm = await this.permissions.check(
            tc.name,
            context,
            context.onPermissionRequest,
          )

          if (!perm.granted) {
            result = {
              isError: true,
              content: [{ type: 'error', text: `Permission denied: ${perm.reason}` }],
            }
          } else {
            try {
              const parsed = tool.inputSchema.parse(tc.input)
              result = await tool.execute(parsed, context)
            } catch (err) {
              result = {
                isError: true,
                content: [{ type: 'error', text: `Tool execution failed: ${String(err)}` }],
              }
            }
          }
        }

        toolResultBlocks.push({
          type: 'tool_result',
          tool_use_id: tc.id,
          content: result.content,
          is_error: result.isError,
        })
      }

      messages.push({ role: 'tool', content: toolResultBlocks })
    }

    yield { type: 'error', message: `Max tool call rounds (${this.maxToolCallRounds}) exceeded.` }
  }

  get cost(): CostTracker {
    return this.costTracker
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
