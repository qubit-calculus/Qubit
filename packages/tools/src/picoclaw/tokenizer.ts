/**
 * Token estimation heuristic — ported from picoclaw/pkg/tokenizer/
 * ~2.5 characters per token approximation for all supported model families.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export interface MessagePart {
  text?: string
}

export interface ToolCall {
  id?: string
  type?: string
  function?: { name?: string; arguments?: string }
}

export interface ChatMessage {
  content?: string
  reasoningContent?: string
  systemParts?: MessagePart[]
  toolCalls?: ToolCall[]
  toolCallId?: string
  /** Fixed-cost media items (images, audio, etc.) */
  mediaItems?: number
}

export interface ToolDefinition {
  function: {
    name: string
    description?: string
    parameters?: Record<string, unknown>
  }
}

// ── Constants ────────────────────────────────────────────────────────────────

/** Characters per token (heuristic, covers most tiktoken-class tokenizers) */
const CHARS_PER_TOKEN = 2.5
/** Fixed token overhead per message envelope */
const MESSAGE_OVERHEAD_CHARS = 12
/** Fixed token cost per media item */
const MEDIA_ITEM_TOKENS = 256
/** JSON overhead per system part / tool def */
const JSON_OVERHEAD_CHARS = 20

// ── Estimation ───────────────────────────────────────────────────────────────

function charsToTokens(chars: number): number {
  return Math.ceil((chars * 2) / 5)
}

/**
 * Estimate token count for a single chat message.
 */
export function estimateMessageTokens(msg: ChatMessage): number {
  let chars = MESSAGE_OVERHEAD_CHARS

  if (msg.content) chars += msg.content.length
  if (msg.reasoningContent) chars += msg.reasoningContent.length

  if (msg.systemParts) {
    for (const part of msg.systemParts) {
      chars += (part.text?.length ?? 0) + JSON_OVERHEAD_CHARS
    }
  }

  if (msg.toolCalls) {
    for (const tc of msg.toolCalls) {
      chars += (tc.id?.length ?? 0)
        + (tc.type?.length ?? 0)
        + (tc.function?.name?.length ?? 0)
        + (tc.function?.arguments?.length ?? 0)
    }
  }

  if (msg.toolCallId) chars += msg.toolCallId.length

  let tokens = charsToTokens(chars)

  // Media items use a fixed token budget
  if (msg.mediaItems && msg.mediaItems > 0) {
    tokens += msg.mediaItems * MEDIA_ITEM_TOKENS
  }

  return tokens
}

/**
 * Estimate token count for an array of tool definitions.
 */
export function estimateToolDefsTokens(defs: ToolDefinition[]): number {
  let chars = 0
  for (const def of defs) {
    chars += def.function.name.length
    chars += def.function.description?.length ?? 0
    chars += def.function.parameters
      ? JSON.stringify(def.function.parameters).length
      : 0
    chars += JSON_OVERHEAD_CHARS
  }
  return charsToTokens(chars)
}

/**
 * Quick single-string token estimate.
 */
export function estimateTokens(text: string): number {
  return charsToTokens(text.length)
}
