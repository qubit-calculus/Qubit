import { z } from 'zod'
import type {
  Tool,
  ToolResult,
  ToolExecutionContext,
  PermissionMode,
  ToolSchema,
} from './types/index.js'

// ─── Base Tool Class ──────────────────────────────────────────────────────────
// Extend this to create any Qubit tool.
export abstract class BaseTool<TSchema extends z.ZodTypeAny = z.ZodTypeAny>
  implements Tool<TSchema>
{
  abstract readonly name: string
  abstract readonly description: string
  abstract readonly inputSchema: TSchema
  abstract readonly permission: PermissionMode

  readonly readonly?: boolean = false
  readonly batchable?: boolean = false

  private _progressCallback?: (message: string) => void

  set onProgress(cb: (message: string) => void) {
    this._progressCallback = cb
  }

  protected reportProgress(message: string): void {
    this._progressCallback?.(message)
  }

  abstract execute(
    input: z.infer<TSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult>

  /** Helper: Return a text success result */
  protected ok(text: string): ToolResult {
    return { content: [{ type: 'text', text }] }
  }

  /** Helper: Return an error result */
  protected err(message: string): ToolResult {
    return {
      isError: true,
      content: [{ type: 'error', text: message }],
    }
  }
}

// ─── Tool Registry ────────────────────────────────────────────────────────────
export class ToolRegistry {
  private readonly tools = new Map<string, Tool>()

  register(tool: Tool): void {
    this.tools.set(tool.name, tool)
  }

  get(name: string): Tool | undefined {
    return this.tools.get(name)
  }

  list(): Tool[] {
    return [...this.tools.values()]
  }

  get schemas(): ToolSchema[] {
    return this.list().map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    }))
  }
}
