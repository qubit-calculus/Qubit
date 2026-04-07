/**
 * Per-model token counting and budget tracking.
 * Transcribed from: srcodes/picoclaw/pkg/tokenizer/estimator.go (lines 10-91)
 *
 * Uses the same 2.5 chars/token heuristic as picoclaw (chars * 2 / 5).
 * Model-specific adjustments for known tokenizer behaviors.
 * R-05: Pure functions, no I/O.
 */

/** Per-message overhead for role label, JSON structure, separators. */
const MESSAGE_OVERHEAD_CHARS = 12

/** Approximate tokens per media item (images, audio, video). */
const MEDIA_TOKENS_PER_ITEM = 256

/**
 * Model-specific multipliers for token estimation.
 * GPT models tend to use ~4 chars/token, Claude models ~3.5 chars/token.
 * Default (2.5 chars/token) is deliberately conservative (overestimates).
 */
const MODEL_MULTIPLIERS: Record<string, number> = {
  'gpt-4': 0.85,
  'gpt-4o': 0.85,
  'gpt-4o-mini': 0.85,
  'gpt-3.5-turbo': 0.85,
  'claude-3-opus': 1.0,
  'claude-3-sonnet': 1.0,
  'claude-sonnet-4-6': 1.0,
  'claude-3-haiku': 1.0,
}

function getMultiplier(model: string): number {
  const lower = model.toLowerCase()
  for (const [key, mult] of Object.entries(MODEL_MULTIPLIERS)) {
    if (lower.includes(key)) return mult
  }
  return 1.0
}

/**
 * Count estimated tokens for a text string.
 * Mirrors picoclaw EstimateMessageTokens (estimator.go:10-67).
 *
 * @param text - Input text to estimate
 * @param model - Model ID for model-specific adjustments (optional)
 * @returns Estimated token count
 */
export function countTokens(text: string, model = 'default'): number {
  if (!text) return 0
  const chars = [...text].length // Unicode-aware character count
  const baseTokens = Math.ceil((chars + MESSAGE_OVERHEAD_CHARS) * 2 / 5)
  return Math.ceil(baseTokens * getMultiplier(model))
}

/**
 * Estimate tokens for a message with tool calls and media.
 * Direct port of picoclaw EstimateMessageTokens.
 */
export function countMessageTokens(message: {
  content: string
  toolCalls?: { id: string; name: string; arguments: string }[]
  toolCallId?: string
  mediaCount?: number
}, model = 'default'): number {
  let chars = [...message.content].length

  if (message.toolCalls) {
    for (const tc of message.toolCalls) {
      chars += tc.id.length + tc.name.length + tc.arguments.length
    }
  }

  if (message.toolCallId) {
    chars += message.toolCallId.length
  }

  chars += MESSAGE_OVERHEAD_CHARS

  let tokens = Math.ceil(chars * 2 / 5)
  tokens += (message.mediaCount ?? 0) * MEDIA_TOKENS_PER_ITEM
  return Math.ceil(tokens * getMultiplier(model))
}

/**
 * Truncate text to fit within a token budget.
 * Uses the same estimation heuristic in reverse.
 */
export function truncateToTokenLimit(text: string, maxTokens: number, model = 'default'): string {
  if (countTokens(text, model) <= maxTokens) return text

  const mult = getMultiplier(model)
  // Reverse: tokens = ceil((chars + overhead) * 2/5 * mult)
  // chars = floor(tokens / mult * 5/2) - overhead
  const maxChars = Math.floor((maxTokens / mult) * 5 / 2) - MESSAGE_OVERHEAD_CHARS
  if (maxChars <= 0) return ''

  return [...text].slice(0, maxChars).join('')
}

/** TokenCounter class for stateful budget tracking. */
export class TokenCounter {
  private used = 0
  constructor(private readonly budget: number) {}

  /** Count and track tokens for text. Returns estimated count. */
  count(text: string, model = 'default'): number {
    const tokens = countTokens(text, model)
    this.used += tokens
    return tokens
  }

  get remaining(): number { return Math.max(0, this.budget - this.used) }
  get totalUsed(): number { return this.used }
  get isOverBudget(): boolean { return this.used > this.budget }

  reset(): void { this.used = 0 }
}
