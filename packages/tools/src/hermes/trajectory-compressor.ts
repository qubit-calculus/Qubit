/**
 * Trajectory compressor — TypeScript port of
 * srcodes/hermes-agent/trajectory_compressor.py
 *
 * Post-processes completed agent trajectories to compress them
 * within a target token budget while preserving training signal quality.
 *
 * Compression strategy:
 *  1. Protect first turns (system, human, first assistant, first tool)
 *  2. Protect last N turns (final actions and conclusions)
 *  3. Compress MIDDLE turns only — replace with summary
 *  4. Replace compressed region with a single summary message
 */

import { OPENROUTER_BASE_URL } from './hermes-paths'

// ── Types ────────────────────────────────────────────────────────────────────

export interface TrajectoryCompressionConfig {
  /** Max tokens for the final trajectory (default 15250) */
  targetMaxTokens: number
  /** Token budget for the summary (default 750) */
  summaryTargetTokens: number
  /** Protect system prompt turn (default true) */
  protectFirstSystem: boolean
  /** Protect first human turn (default true) */
  protectFirstHuman: boolean
  /** Protect first assistant turn (default true) */
  protectFirstAssistant: boolean
  /** Protect first tool turn (default true) */
  protectFirstTool: boolean
  /** Number of tail turns to protect (default 4) */
  protectLastNTurns: number
  /** Model for summarization (default gemini-3-flash-preview) */
  summarizationModel: string
  /** API base URL for summarization */
  baseUrl: string
  /** Temperature for summarization calls (default 0.3) */
  temperature: number
  /** Max retry attempts (default 3) */
  maxRetries: number
  /** Whether to skip trajectories already under target (default true) */
  skipUnderTarget: boolean
  /** Number of parallel workers (default 4) */
  numWorkers: number
  /** Append notice to first human prompt (default true) */
  addSummaryNotice: boolean
  /** Notice text for summary (default: tool output summary note) */
  summaryNoticeText: string
}

export interface TrajectoryTurn {
  role: string
  content?: string
  tool_calls?: unknown[]
  tool_call_id?: string
  name?: string
}

export interface TrajectoryMetrics {
  originalTokens: number
  compressedTokens: number
  tokensSaved: number
  compressionRatio: number
  originalTurns: number
  compressedTurns: number
  turnsRemoved: number
  wasCompressed: boolean
  stillOverLimit: boolean
  skippedUnderTarget: boolean
}

// ── Defaults ─────────────────────────────────────────────────────────────────

const CHARS_PER_TOKEN = 4

export const DEFAULT_TRAJECTORY_CONFIG: TrajectoryCompressionConfig = {
  targetMaxTokens: 15_250,
  summaryTargetTokens: 750,
  protectFirstSystem: true,
  protectFirstHuman: true,
  protectFirstAssistant: true,
  protectFirstTool: true,
  protectLastNTurns: 4,
  summarizationModel: 'google/gemini-3-flash-preview',
  baseUrl: OPENROUTER_BASE_URL,
  temperature: 0.3,
  maxRetries: 3,
  skipUnderTarget: true,
  numWorkers: 4,
  addSummaryNotice: true,
  summaryNoticeText:
    '\n\nSome of your previous tool responses may be summarized to preserve context.',
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN)
}

function estimateTurnsTokens(turns: TrajectoryTurn[]): number {
  let total = 0
  for (const t of turns) {
    total += 4 // overhead per turn
    if (t.content) total += estimateTokens(t.content)
    if (t.tool_calls) total += estimateTokens(JSON.stringify(t.tool_calls))
    total += 1 // role token
  }
  return total + 2
}

// ── TrajectoryCompressor ─────────────────────────────────────────────────────

export class TrajectoryCompressor {
  readonly config: TrajectoryCompressionConfig

  /**
   * Summarization callback — injected, never instantiated internally.
   *
   * @param turns - The turns to summarize
   * @param maxTokens - Token budget for the summary
   * @returns Summary text
   */
  summarize: ((turns: TrajectoryTurn[], maxTokens: number) => Promise<string>) | null = null

  constructor(config?: Partial<TrajectoryCompressionConfig>) {
    this.config = { ...DEFAULT_TRAJECTORY_CONFIG, ...config }
  }

  /**
   * Identify which initial turns to protect based on config.
   */
  private _protectedHeadCount(turns: TrajectoryTurn[]): number {
    let count = 0
    const seen = new Set<string>()

    for (const turn of turns) {
      const shouldProtect =
        (this.config.protectFirstSystem && turn.role === 'system' && !seen.has('system')) ||
        (this.config.protectFirstHuman && turn.role === 'user' && !seen.has('user')) ||
        (this.config.protectFirstAssistant && turn.role === 'assistant' && !seen.has('assistant')) ||
        (this.config.protectFirstTool && turn.role === 'tool' && !seen.has('tool'))

      if (!shouldProtect) break

      seen.add(turn.role)
      count++
    }
    return count
  }

  /**
   * Compress a single trajectory to fit within the token target.
   * Returns the compressed turns and metrics.
   */
  async compressTrajectory(turns: TrajectoryTurn[]): Promise<{ turns: TrajectoryTurn[]; metrics: TrajectoryMetrics }> {
    const originalTokens = estimateTurnsTokens(turns)

    // Initialize metrics
    const metrics: TrajectoryMetrics = {
      originalTokens,
      compressedTokens: originalTokens,
      tokensSaved: 0,
      compressionRatio: 1.0,
      originalTurns: turns.length,
      compressedTurns: turns.length,
      turnsRemoved: 0,
      wasCompressed: false,
      stillOverLimit: false,
      skippedUnderTarget: false,
    }

    // Already under target?
    if (originalTokens <= this.config.targetMaxTokens && this.config.skipUnderTarget) {
      metrics.skippedUnderTarget = true
      return { turns, metrics }
    }

    // Determine protected regions
    const headCount = this._protectedHeadCount(turns)
    const tailCount = Math.min(this.config.protectLastNTurns, turns.length - headCount)

    const head = turns.slice(0, headCount)
    const tail = turns.slice(Math.max(headCount, turns.length - tailCount))
    const middle = turns.slice(headCount, Math.max(headCount, turns.length - tailCount))

    if (middle.length === 0) {
      // Nothing to compress
      return { turns, metrics }
    }

    // Generate summary of middle turns
    let summaryText: string
    if (this.summarize) {
      summaryText = await this.summarize(middle, this.config.summaryTargetTokens)
    } else {
      // Deterministic fallback — serialize and truncate
      const serialized = middle.map((t) => `[${t.role}] ${t.content ?? ''}`).join('\n')
      summaryText = serialized.slice(0, this.config.summaryTargetTokens * CHARS_PER_TOKEN)
    }

    const summaryTurn: TrajectoryTurn = {
      role: 'user',
      content: `[COMPRESSED CONTEXT]\n${summaryText}`,
    }

    // Optionally add notice to first human turn
    if (this.config.addSummaryNotice && head.length > 0) {
      const firstHuman = head.find((t) => t.role === 'user')
      if (firstHuman && firstHuman.content) {
        firstHuman.content += this.config.summaryNoticeText
      }
    }

    const compressed = [...head, summaryTurn, ...tail]
    const compressedTokens = estimateTurnsTokens(compressed)

    metrics.compressedTokens = compressedTokens
    metrics.tokensSaved = originalTokens - compressedTokens
    metrics.compressionRatio = compressedTokens > 0 ? originalTokens / compressedTokens : 1.0
    metrics.compressedTurns = compressed.length
    metrics.turnsRemoved = turns.length - compressed.length
    metrics.wasCompressed = true
    metrics.stillOverLimit = compressedTokens > this.config.targetMaxTokens

    return { turns: compressed, metrics }
  }

  /**
   * Compress multiple trajectories in sequence.
   */
  async compressBatch(
    trajectories: TrajectoryTurn[][],
    onProgress?: (idx: number, total: number, metrics: TrajectoryMetrics) => void,
  ): Promise<{ results: { turns: TrajectoryTurn[]; metrics: TrajectoryMetrics }[]; aggregate: AggregateMetrics }> {
    const results: { turns: TrajectoryTurn[]; metrics: TrajectoryMetrics }[] = []

    for (let i = 0; i < trajectories.length; i++) {
      const result = await this.compressTrajectory(trajectories[i])
      results.push(result)
      onProgress?.(i, trajectories.length, result.metrics)
    }

    return { results, aggregate: computeAggregate(results.map((r) => r.metrics)) }
  }
}

// ── Aggregate metrics ────────────────────────────────────────────────────────

export interface AggregateMetrics {
  totalTrajectories: number
  compressed: number
  skipped: number
  stillOverLimit: number
  totalTokensSaved: number
  avgCompressionRatio: number
}

function computeAggregate(metrics: TrajectoryMetrics[]): AggregateMetrics {
  const compressed = metrics.filter((m) => m.wasCompressed)
  return {
    totalTrajectories: metrics.length,
    compressed: compressed.length,
    skipped: metrics.filter((m) => m.skippedUnderTarget).length,
    stillOverLimit: metrics.filter((m) => m.stillOverLimit).length,
    totalTokensSaved: metrics.reduce((sum, m) => sum + m.tokensSaved, 0),
    avgCompressionRatio:
      compressed.length > 0
        ? compressed.reduce((s, m) => s + m.compressionRatio, 0) / compressed.length
        : 1.0,
  }
}
