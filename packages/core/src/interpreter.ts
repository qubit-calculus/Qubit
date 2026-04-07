import type { TypedEffect } from './effect.js'
import type { ToolRegistry } from './tool.js'
import type { ToolExecutionContext, ToolResult } from './types/index.js'
import { makeStatusEvent, type StatusEvent } from './status-feed.js'

export class EffectInterpreter {
  constructor(private readonly tools: ToolRegistry) {}

  /** Callback for status events — UI layer subscribes to this. */
  onStatus?: (event: StatusEvent) => void

  /**
   * The strict boundary separating the Pure State Machine (QueryEngine) from Dirty I/O execution.
   */
  async *executeStream(
    effects: AsyncGenerator<TypedEffect, void, ToolResult[] | undefined>,
    context: ToolExecutionContext
  ): AsyncGenerator<TypedEffect, void, unknown> {
    let nextResume: ToolResult[] | undefined = undefined;

    while (true) {
      const { value: effect, done } = await effects.next(nextResume);
      nextResume = undefined;

      if (done) break;

      // We yield the effect immediately to any UI/Orchestrator subscribers
      yield effect;

      // Handle Side-Effects
      switch (effect.type) {
        case 'CallTool':
          const tool = this.tools.get(effect.name);
          if (!tool) {
            nextResume = [{
              isError: true,
              content: [{ type: 'error', text: `Unknown tool: ${effect.name}` }]
            }];
          } else {
            // Emit status: tool starting
            this.onStatus?.(makeStatusEvent('tool-running', `Running ${effect.name}…`, effect.name))
            const startTime = Date.now()

            try {
              const parsed = tool.inputSchema.parse(effect.input);
              const result = await tool.execute(parsed, context);
              const durationMs = Date.now() - startTime
              this.onStatus?.(makeStatusEvent(
                result.isError ? 'tool-failed' : 'tool-completed',
                result.isError ? `${effect.name} failed` : `${effect.name} completed`,
                effect.name,
                durationMs,
              ))
              nextResume = [result];
            } catch (err) {
              const durationMs = Date.now() - startTime
              this.onStatus?.(makeStatusEvent('tool-failed', `${effect.name} failed: ${err}`, effect.name, durationMs))
              nextResume = [{
                isError: true,
                content: [{ type: 'error', text: `Execution failed: ${err}` }]
              }];
            }
          }
          break;

        case 'UpdateMemory':
          // Hook for LanceDB ANN integrations
          break;
      }
    }
  }
}
