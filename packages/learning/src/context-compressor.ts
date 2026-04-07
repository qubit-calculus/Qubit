/**
 * Context Compressor — Live session context window management.
 *
 * Faithfully ported from hermes-agent/agent/context_compressor.py.
 *
 * Different from trajectory compression — this happens DURING live sessions
 * when the context window fills up:
 *
 *   1. Prune old tool results (cheap, no LLM call)
 *   2. Protect head messages (system prompt + first exchange)
 *   3. Protect tail messages by token budget (~20K tokens)
 *   4. Summarize middle turns with structured LLM prompt
 *   5. Iterative summary updates on subsequent compactions
 */

import type { Message, ContentBlock, ModelInfo } from '@qubit/core'

// ── Types ──────────────────────────────────────────────────────────────────

export interface ContextCompressionResult {
  messages: Message[]
  wasCompressed: boolean
  originalCount: number
  compressedCount: number
  summary?: string
}

export interface ContextCompressorOptions {
  /** Fraction of context window at which compression triggers (default: 0.50) */
  thresholdPercent: number
  /** Fraction of remaining budget for tail protection (default: 0.60) */
  summaryTargetRatio: number
  /** Number of head messages to always protect (default: 3) */
  protectHeadCount: number
  /** Model context window size */
  contextLength: number
  /** Estimate function: characters → tokens (default: chars / 4) */
  estimateTokens?: (text: string) => number
}

type SummarizeFn = (turnsToSummarize: string) => Promise<string>

// ── Context Compressor ────────────────────────────────────────────────────

export class ContextCompressor {
  private readonly thresholdTokens: number
  private readonly tailTokenBudget: number
  private readonly protectHeadCount: number
  private readonly estimateTokens: (text: string) => number
  private previousSummary: string | null = null

  constructor(private readonly opts: ContextCompressorOptions) {
    this.thresholdTokens = Math.floor(opts.contextLength * opts.thresholdPercent)
    this.tailTokenBudget = Math.floor(this.thresholdTokens * opts.summaryTargetRatio)
    this.protectHeadCount = opts.protectHeadCount
    this.estimateTokens = opts.estimateTokens ?? ((text) => Math.ceil(text.length / 4))
  }

  static fromModel(model: ModelInfo, overrides?: Partial<ContextCompressorOptions>): ContextCompressor {
    return new ContextCompressor({
      thresholdPercent: 0.50,
      summaryTargetRatio: 0.60,
      protectHeadCount: 3,
      contextLength: model.contextWindow,
      ...overrides,
    })
  }

  // ── Checks ─────────────────────────────────────────────────────────────

  shouldCompress(promptTokens: number): boolean {
    return promptTokens >= this.thresholdTokens
  }

  // ── Core Compression ──────────────────────────────────────────────────

  async compress(
    messages: Message[],
    summarize?: SummarizeFn,
  ): Promise<ContextCompressionResult> {
    const originalCount = messages.length
    if (messages.length <= this.protectHeadCount + 2) {
      return { messages, wasCompressed: false, originalCount, compressedCount: messages.length }
    }

    // Step 1: Prune old tool results (cheap, no LLM)
    let working = this.pruneOldToolResults(messages)

    // Step 2: Identify head (protected) and tail (protected by budget)
    const head = working.slice(0, this.protectHeadCount)
    const rest = working.slice(this.protectHeadCount)

    // Step 3: Walk backwards from end to find tail within budget
    let tailTokens = 0
    let tailStart = rest.length
    for (let i = rest.length - 1; i >= 0; i--) {
      const tokens = this.estimateTokens(messageToText(rest[i]))
      if (tailTokens + tokens > this.tailTokenBudget) break
      tailTokens += tokens
      tailStart = i
    }

    const middle = rest.slice(0, tailStart)
    const tail = rest.slice(tailStart)

    if (middle.length === 0) {
      return { messages: working, wasCompressed: false, originalCount, compressedCount: working.length }
    }

    // Step 4: Summarize middle turns
    let summary: string
    if (summarize) {
      const middleText = this.formatForSummary(middle)
      summary = await summarize(middleText)
    } else {
      summary = this.fallbackSummary(middle)
    }

    // Step 5: Build compressed messages
    const summaryMessage: Message = {
      role: 'user',
      content: this.buildSummaryContent(summary),
    }

    const compressed = [...head, summaryMessage, ...tail]
    this.previousSummary = summary

    return {
      messages: compressed,
      wasCompressed: true,
      originalCount,
      compressedCount: compressed.length,
      summary,
    }
  }

  // ── Tool Result Pruning (from hermes) ─────────────────────────────────

  private pruneOldToolResults(messages: Message[]): Message[] {
    const result: Message[] = []
    // Protect the last N tool results, prune older ones
    const protectTailCount = 4

    let toolResultCount = 0
    // Count total tool results
    for (const msg of messages) {
      if (msg.role === 'tool') toolResultCount++
    }

    let toolResultsSeen = 0
    for (const msg of messages) {
      if (msg.role === 'tool') {
        toolResultsSeen++
        if (toolResultsSeen <= toolResultCount - protectTailCount) {
          // Truncate old tool results
          result.push({
            role: 'tool',
            content: truncateToolResult(msg.content),
          })
          continue
        }
      }
      result.push(msg)
    }

    return result
  }

  // ── Summary Formatting ────────────────────────────────────────────────

  private formatForSummary(messages: Message[]): string {
    const lines = messages.map((m) => {
      const role = m.role.toUpperCase()
      const text = messageToText(m).slice(0, 500)
      return `[${role}] ${text}`
    })

    const previousCtx = this.previousSummary
      ? `\nPrevious summary (update, don't repeat):\n${this.previousSummary}\n\n`
      : ''

    return `${previousCtx}Summarize the following ${messages.length} conversation turns.
Focus on: Goal, Progress, Key Decisions, Files Modified, Next Steps.
Keep under 500 words.\n\n${lines.join('\n\n')}`
  }

  private fallbackSummary(messages: Message[]): string {
    // Simple truncation summary without LLM
    const turns = messages
      .filter((m) => m.role !== 'tool')
      .map((m) => {
        const text = messageToText(m).slice(0, 150)
        return `[${m.role}]: ${text}`
      })
    return `[${messages.length} turns compressed]\n${turns.join('\n')}`
  }

  private buildSummaryContent(summary: string): string {
    return `[CONTEXT SUMMARY — Previous conversation compressed]\n${summary}\n[END SUMMARY — Continue from here]`
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────

function messageToText(msg: Message): string {
  if (typeof msg.content === 'string') return msg.content
  return (msg.content as ContentBlock[])
    .map((b) => {
      if (b.type === 'text') return b.text
      if (b.type === 'thinking') return b.thinking
      if (b.type === 'tool_use') return `[tool: ${b.name}(${JSON.stringify(b.input).slice(0, 200)})]`
      if (b.type === 'tool_result') {
        return b.content.map((c) => ('text' in c ? c.text : '')).join('').slice(0, 200)
      }
      return ''
    })
    .join('')
}

function truncateToolResult(content: ContentBlock[] | string): ContentBlock[] | string {
  if (typeof content === 'string') {
    return content.length > 200 ? content.slice(0, 200) + '\n[truncated]' : content
  }
  return (content as ContentBlock[]).map((b) => {
    if (b.type === 'tool_result') {
      return {
        ...b,
        content: b.content.map((c) => {
          if ('text' in c && c.text.length > 200) {
            return { ...c, text: c.text.slice(0, 200) + '\n[truncated]' }
          }
          return c
        }),
      }
    }
    return b
  }) as ContentBlock[]
}
