import type { UsageStats, ModelInfo } from './types/index.js'

// ─── Cost Tracker ─────────────────────────────────────────────────────────────
// Tracks token usage and cost across all LLM calls in a session.
// Inspired by claude-code-main/src/cost-tracker.ts

export interface CostEntry {
  model: string
  provider: string
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  estimatedCostUsd: number
  timestamp: number
}

export class CostTracker {
  private readonly entries: CostEntry[] = []

  record(usage: UsageStats, model: ModelInfo): void {
    const inputCost = (usage.inputTokens * (model.costPerInputToken ?? 0))
    const outputCost = (usage.outputTokens * (model.costPerOutputToken ?? 0))
    const cacheReadCost = ((usage.cacheReadTokens ?? 0) * (model.costPerInputToken ?? 0) * 0.1)
    const cacheWriteCost = ((usage.cacheWriteTokens ?? 0) * (model.costPerInputToken ?? 0) * 1.25)

    this.entries.push({
      model: model.id,
      provider: model.provider,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      cacheReadTokens: usage.cacheReadTokens ?? 0,
      cacheWriteTokens: usage.cacheWriteTokens ?? 0,
      estimatedCostUsd: inputCost + outputCost + cacheReadCost + cacheWriteCost,
      timestamp: Date.now(),
    })
  }

  get totalCostUsd(): number {
    return this.entries.reduce((sum, e) => sum + e.estimatedCostUsd, 0)
  }

  get totalTokens(): { input: number; output: number; cacheRead: number; cacheWrite: number } {
    return this.entries.reduce(
      (acc, e) => ({
        input: acc.input + e.inputTokens,
        output: acc.output + e.outputTokens,
        cacheRead: acc.cacheRead + e.cacheReadTokens,
        cacheWrite: acc.cacheWrite + e.cacheWriteTokens,
      }),
      { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    )
  }

  get summary(): string {
    const cost = this.totalCostUsd
    const tokens = this.totalTokens
    const costStr = cost < 0.001 ? '<$0.001' : `$${cost.toFixed(4)}`
    return `${tokens.input + tokens.output} tokens (↑${tokens.input} ↓${tokens.output}) · ${costStr}`
  }

  reset(): void {
    this.entries.length = 0
  }
}
