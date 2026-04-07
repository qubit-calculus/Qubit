/**
 * Context compressor — TypeScript port of
 * srcodes/hermes-agent/agent/context_compressor.py
 *
 * Compresses conversation context when approaching the model's context limit.
 * Protects head (system prompt) and tail (recent messages) while summarizing
 * the middle turns via an auxiliary LLM call.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export interface Message {
  role: string
  content?: string
  tool_call_id?: string
  tool_calls?: unknown[]
  name?: string
}

export interface CompressorConfig {
  /** Model identifier for context length lookup */
  model: string
  /** Context length override (otherwise looked up) */
  contextLength?: number
  /** Fraction of context at which compression triggers (default 0.50) */
  thresholdPercent?: number
  /** Number of initial messages to protect (default 3) */
  protectFirstN?: number
  /** Number of recent messages to protect (default 20) */
  protectLastN?: number
  /** Ratio of token budget for tail protection (default 0.20) */
  summaryTargetRatio?: number
  /** Override model used for summarization */
  summaryModel?: string
}

export interface CompressorStatus {
  lastPromptTokens: number
  thresholdTokens: number
  contextLength: number
  usagePercent: number
  compressionCount: number
}

export interface CompressResult {
  messages: Message[]
  summary: string
  tokensBeforeCompress: number
  tokensAfterCompress: number
}

// ── Constants ────────────────────────────────────────────────────────────────

export const SUMMARY_PREFIX =
  '[CONTEXT COMPACTION] Earlier turns in this conversation were compacted ' +
  'to save context space. The summary below describes work that was ' +
  'already completed, and the current session state may still reflect ' +
  'that work (for example, files may already be changed). Use the summary ' +
  'and the current state to continue from where things left off, and ' +
  'avoid repeating work:'

const PRUNED_TOOL_PLACEHOLDER = '[Old tool output cleared to save context space]'

const MIN_SUMMARY_TOKENS = 2000
const SUMMARY_RATIO = 0.20
const SUMMARY_TOKENS_CEILING = 12_000
const CHARS_PER_TOKEN = 4

// Default context length if no model-specific value is available
const DEFAULT_CONTEXT_LENGTH = 128_000

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Rough token estimate: ~4 chars per token.
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN)
}

/**
 * Estimate total tokens for a list of messages.
 */
export function estimateMessagesTokens(messages: Message[]): number {
  let total = 0
  for (const m of messages) {
    total += 4 // per-message overhead
    if (m.content) total += estimateTokens(m.content)
    if (m.role) total += 1
    if (m.tool_calls) total += estimateTokens(JSON.stringify(m.tool_calls))
    if (m.tool_call_id) total += estimateTokens(m.tool_call_id)
  }
  return total + 2 // reply priming
}

// ── ContextCompressor ────────────────────────────────────────────────────────

export class ContextCompressor {
  readonly model: string
  readonly contextLength: number
  readonly thresholdTokens: number
  readonly protectFirstN: number
  readonly protectLastN: number
  readonly summaryTargetRatio: number
  readonly summaryModel: string

  private _compressionCount = 0
  private _lastPromptTokens = 0
  private _previousSummary: string | null = null

  private _maxSummaryTokens: number
  private _tailTokenBudget: number

  /**
   * Callback to perform summarization. Injected so the compressor
   * has no direct dependency on any provider SDK.
   *
   * @param systemPrompt - Instruction prompt for the summarizer
   * @param userContent  - Text to summarize
   * @param maxTokens    - Budget for summary output
   * @returns The summary text
   */
  summarize: ((systemPrompt: string, userContent: string, maxTokens: number) => Promise<string>) | null = null

  constructor(config: CompressorConfig) {
    this.model = config.model
    this.contextLength = config.contextLength ?? DEFAULT_CONTEXT_LENGTH
    const thresholdPct = config.thresholdPercent ?? 0.50
    this.thresholdTokens = Math.floor(this.contextLength * thresholdPct)
    this.protectFirstN = config.protectFirstN ?? 3
    this.protectLastN = config.protectLastN ?? 20
    this.summaryTargetRatio = Math.max(0.10, Math.min(config.summaryTargetRatio ?? 0.20, 0.80))
    this.summaryModel = config.summaryModel ?? ''

    const targetTokens = Math.floor(this.thresholdTokens * this.summaryTargetRatio)
    this._tailTokenBudget = targetTokens
    this._maxSummaryTokens = Math.min(
      Math.floor(this.contextLength * 0.05),
      SUMMARY_TOKENS_CEILING,
    )
  }

  // ── Status ─────────────────────────────────────────────────────────────

  updateFromUsage(promptTokens: number): void {
    this._lastPromptTokens = promptTokens
  }

  shouldCompress(promptTokens?: number): boolean {
    const tokens = promptTokens ?? this._lastPromptTokens
    return tokens >= this.thresholdTokens
  }

  shouldCompressPreflight(messages: Message[]): boolean {
    return estimateMessagesTokens(messages) >= this.thresholdTokens
  }

  getStatus(): CompressorStatus {
    return {
      lastPromptTokens: this._lastPromptTokens,
      thresholdTokens: this.thresholdTokens,
      contextLength: this.contextLength,
      usagePercent: this.contextLength
        ? Math.min(100, (this._lastPromptTokens / this.contextLength) * 100)
        : 0,
      compressionCount: this._compressionCount,
    }
  }

  // ── Pre-pass: prune old tool results ───────────────────────────────────

  pruneOldToolResults(messages: Message[], protectTailCount: number): { messages: Message[]; pruned: number } {
    if (!messages.length) return { messages, pruned: 0 }

    const result = messages.map((m) => ({ ...m }))
    let pruned = 0
    const boundary = result.length - protectTailCount

    for (let i = 0; i < boundary; i++) {
      const msg = result[i]
      if (msg.role !== 'tool') continue
      const content = msg.content ?? ''
      if (!content || content === PRUNED_TOOL_PLACEHOLDER) continue
      if (content.length > 200) {
        result[i] = { ...msg, content: PRUNED_TOOL_PLACEHOLDER }
        pruned++
      }
    }

    return { messages: result, pruned }
  }

  // ── Main compression ──────────────────────────────────────────────────

  async compress(messages: Message[]): Promise<CompressResult> {
    const tokensBefore = estimateMessagesTokens(messages)

    // Prune tool results first (cheap)
    const { messages: pruned } = this.pruneOldToolResults(messages, this.protectLastN)

    // Split into head / middle / tail
    const head = pruned.slice(0, this.protectFirstN)
    const tail = pruned.slice(Math.max(this.protectFirstN, pruned.length - this.protectLastN))
    const middle = pruned.slice(this.protectFirstN, Math.max(this.protectFirstN, pruned.length - this.protectLastN))

    if (middle.length === 0) {
      return { messages: pruned, summary: '', tokensBeforeCompress: tokensBefore, tokensAfterCompress: tokensBefore }
    }

    // Generate summary of middle turns
    const summaryBudget = this._computeSummaryBudget(middle)
    const serialized = this._serializeForSummary(middle)

    let summaryText: string
    if (this.summarize) {
      const systemPrompt = this._buildSummaryPrompt()
      summaryText = await this.summarize(systemPrompt, serialized, summaryBudget)
    } else {
      // Fallback: deterministic truncation
      summaryText = serialized.slice(0, summaryBudget * CHARS_PER_TOKEN)
    }

    const summaryMessage: Message = {
      role: 'user',
      content: `${SUMMARY_PREFIX}\n\n${summaryText}`,
    }

    this._previousSummary = summaryText
    this._compressionCount++

    const compressed = [...head, summaryMessage, ...tail]
    const tokensAfter = estimateMessagesTokens(compressed)

    return {
      messages: compressed,
      summary: summaryText,
      tokensBeforeCompress: tokensBefore,
      tokensAfterCompress: tokensAfter,
    }
  }

  // ── Private helpers ───────────────────────────────────────────────────

  private _computeSummaryBudget(turns: Message[]): number {
    const contentTokens = estimateMessagesTokens(turns)
    const budget = Math.floor(contentTokens * SUMMARY_RATIO)
    return Math.max(MIN_SUMMARY_TOKENS, Math.min(budget, this._maxSummaryTokens))
  }

  private _serializeForSummary(turns: Message[]): string {
    const lines: string[] = []
    for (const m of turns) {
      const role = m.role.toUpperCase()
      const content = m.content ?? ''
      if (m.tool_calls) {
        const calls = JSON.stringify(m.tool_calls)
        lines.push(`[${role}] (tool_calls: ${calls})`)
      } else if (m.tool_call_id) {
        const short = content.length > 500 ? content.slice(0, 500) + '...' : content
        lines.push(`[TOOL:${m.name ?? m.tool_call_id}] ${short}`)
      } else {
        lines.push(`[${role}] ${content}`)
      }
    }
    return lines.join('\n')
  }

  private _buildSummaryPrompt(): string {
    const base = `You are a context compression assistant. Summarize the conversation turns below into a structured summary with these sections:

1. **Goal**: What the user/agent is trying to accomplish
2. **Progress**: What has been done so far (key actions and results)
3. **Decisions**: Important choices or decisions made
4. **Files**: Key files created, modified, or referenced
5. **Next Steps**: What was about to happen next

Be concise but preserve critical details. Do not lose any information about errors, decisions, or file paths.`

    if (this._previousSummary) {
      return base + `\n\nPrevious summary to UPDATE (incorporate new turns into this):\n${this._previousSummary}`
    }
    return base
  }
}
