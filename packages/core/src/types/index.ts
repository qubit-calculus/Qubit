import { z } from 'zod'

// ─── Permission Models ────────────────────────────────────────────────────────
export type PermissionMode =
  | 'default'          // user prompted on first use
  | 'auto'             // always allow
  | 'bypassPermissions' // no prompt, no logging
  | 'plan'             // plan mode — read-only

// ─── Tool Input Schema ────────────────────────────────────────────────────────
export interface ToolSchema<TInput extends z.ZodTypeAny = z.ZodTypeAny> {
  name: string
  description: string
  inputSchema: TInput
}

// ─── Tool Execution Result ────────────────────────────────────────────────────
export type ToolResultContent =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mediaType: string }
  | { type: 'error'; text: string }

export interface ToolResult {
  content: ToolResultContent[]
  isError?: boolean
}

// ─── Tool Definition ──────────────────────────────────────────────────────────
export interface Tool<TInput extends z.ZodTypeAny = z.ZodTypeAny> {
  name: string
  description: string
  inputSchema: TInput

  /** Permission required to run this tool */
  permission: PermissionMode

  /** Whether this tool is read-only (safe in plan mode) */
  readonly?: boolean

  /** Whether this tool can be batched */
  batchable?: boolean

  /** Execute with validated input */
  execute(input: z.infer<TInput>, context: ToolExecutionContext): Promise<ToolResult>

  /** Optional progress reporter */
  onProgress?: (message: string) => void
}

// ─── Execution Context ────────────────────────────────────────────────────────
export interface ToolExecutionContext {
  sessionId: string
  workspaceRoot: string
  permissionMode: PermissionMode
  correlationId?: string
  onPermissionRequest?: (tool: string, description: string) => Promise<boolean>
  signal?: AbortSignal
}

// ─── Message Types ────────────────────────────────────────────────────────────
export type MessageRole = 'user' | 'assistant' | 'tool'

export interface TextBlock {
  type: 'text'
  text: string
}

export interface ToolUseBlock {
  type: 'tool_use'
  id: string
  name: string
  input: Record<string, unknown>
}

export interface ToolResultBlock {
  type: 'tool_result'
  tool_use_id: string
  content: ToolResultContent[]
  is_error?: boolean
}

export interface ThinkingBlock {
  type: 'thinking'
  thinking: string
}

export type ContentBlock = TextBlock | ToolUseBlock | ToolResultBlock | ThinkingBlock

export interface Message {
  role: MessageRole
  content: ContentBlock[] | string
}

// ─── Provider / Model Types ───────────────────────────────────────────────────
export interface ModelInfo {
  id: string
  provider: string
  name: string
  contextWindow: number
  maxOutput: number
  supportsVision?: boolean
  supportsThinking?: boolean
  costPerInputToken?: number   // USD per token
  costPerOutputToken?: number  // USD per token
}

export interface QueryOptions {
  model: ModelInfo
  messages: Message[]
  tools?: Tool[]
  systemPrompt?: string
  maxTokens?: number
  temperature?: number
  thinking?: boolean
  signal?: AbortSignal
}

export interface QueryStreamEvent {
  type: 'text' | 'tool_use_start' | 'tool_use_delta' | 'tool_use_end' | 'usage' | 'error' | 'done'
  data?: unknown
}

export interface UsageStats {
  inputTokens: number
  outputTokens: number
  cacheReadTokens?: number
  cacheWriteTokens?: number
}
