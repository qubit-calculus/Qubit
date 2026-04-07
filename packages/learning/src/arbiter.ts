/**
 * Hierarchical Arbiter — Qubit's intelligent budget and behavior controller.
 *
 * Unlike Hermes (which can get stuck in infinite reasoning loops), the Arbiter
 * dynamically disables heavyweight subsystems (Critics, Learning loops, deep
 * thinking) when token budget is low or latency is high.
 *
 * Architecture:
 *   Layer 0 (Always On): Core tools (bash, file-read/write, grep, glob)
 *   Layer 1 (Standard):  Skills loading, memory recall, web search
 *   Layer 2 (Expensive):  Agent spawning, cron scheduling, trajectory saving
 *   Layer 3 (Heavy):      Learning loop (skill auto-creation), context compression,
 *                          trajectory compression, RL training
 *
 * The Arbiter checks budget + latency before each turn and returns the
 * maximum allowed layer. Tools above that layer are excluded from the
 * tool list sent to the model.
 */

// ── Types ──────────────────────────────────────────────────────────────────

export type ArbiterLayer = 0 | 1 | 2 | 3

export interface ArbiterState {
  /** Tokens used so far in this session */
  tokensUsed: { input: number; output: number }
  /** Maximum token budget for this session */
  tokenBudget: { input: number; output: number }
  /** Rolling average latency of last 5 LLM calls (ms) */
  avgLatencyMs: number
  /** Number of turns in this session */
  turnCount: number
  /** Whether the user explicitly requested deep thinking */
  userRequestedDeepThinking: boolean
}

export interface ArbiterConfig {
  /** Fraction of budget remaining below which Layer 3 is disabled (default: 0.30) */
  layer3BudgetThreshold: number
  /** Fraction of budget remaining below which Layer 2 is disabled (default: 0.15) */
  layer2BudgetThreshold: number
  /** Fraction of budget remaining below which Layer 1 is disabled (default: 0.05) */
  layer1BudgetThreshold: number
  /** Latency (ms) above which Layer 3 is disabled (default: 15000) */
  layer3LatencyThreshold: number
  /** Latency (ms) above which Layer 2 is disabled (default: 30000) */
  layer2LatencyThreshold: number
  /** Max turns before auto-disabling Layer 3 (default: 50) */
  maxTurnsForLayer3: number
}

export interface ArbiterDecision {
  maxLayer: ArbiterLayer
  reason: string
  /** Specific subsystems disabled */
  disabled: string[]
  /** Budget remaining as fraction (0-1) */
  budgetRemaining: number
}

// ── Tool Layer Classification ─────────────────────────────────────────────

const TOOL_LAYERS: Record<string, ArbiterLayer> = {
  // Layer 0 — Always On
  bash: 0,
  file_read: 0,
  file_write: 0,
  file_edit: 0,
  glob: 0,
  grep: 0,

  // Layer 1 — Standard
  skill: 1,
  sessions: 1,
  web_search: 1,
  web_fetch: 1,
  mcp: 1,
  registry: 1,
  sleep: 1,
  synthetic_output: 1,

  // Layer 2 — Expensive
  agent: 2,
  cron: 2,
  task: 2,

  // Layer 3 — Heavy (learning loop)
  // These aren't separate tools but subsystems controlled by the arbiter
}

/** Subsystems (not tools) controlled at Layer 3 */
const LAYER_3_SUBSYSTEMS = [
  'skill_auto_creation',
  'context_compression',
  'trajectory_saving',
  'learning_loop',
  'ensemble_brain',
]

// ── Default Config ────────────────────────────────────────────────────────

const DEFAULT_CONFIG: ArbiterConfig = {
  layer3BudgetThreshold: 0.30,
  layer2BudgetThreshold: 0.15,
  layer1BudgetThreshold: 0.05,
  layer3LatencyThreshold: 15_000,
  layer2LatencyThreshold: 30_000,
  maxTurnsForLayer3: 50,
}

// ── Arbiter ───────────────────────────────────────────────────────────────

export class Arbiter {
  private readonly config: ArbiterConfig
  private latencyWindow: number[] = []
  private static readonly LATENCY_WINDOW_SIZE = 5

  constructor(config?: Partial<ArbiterConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  /**
   * Record a latency measurement from an LLM call.
   */
  recordLatency(ms: number): void {
    this.latencyWindow.push(ms)
    if (this.latencyWindow.length > Arbiter.LATENCY_WINDOW_SIZE) {
      this.latencyWindow.shift()
    }
  }

  /**
   * Get the rolling average latency.
  */
  get avgLatencyMs(): number {
    if (this.latencyWindow.length === 0) return 0
    return this.latencyWindow.reduce((a, b) => a + b, 0) / this.latencyWindow.length
  }

  /**
   * Evaluate the current state and decide the maximum allowed layer.
   */
  evaluate(state: ArbiterState): ArbiterDecision {
    const totalBudget = state.tokenBudget.input + state.tokenBudget.output
    const totalUsed = state.tokensUsed.input + state.tokensUsed.output
    const budgetRemaining = totalBudget > 0 ? 1 - totalUsed / totalBudget : 1
    const avgLatency = state.avgLatencyMs || this.avgLatencyMs
    const disabled: string[] = []

    // User override: if they explicitly asked for deep thinking, allow Layer 3
    if (state.userRequestedDeepThinking) {
      return {
        maxLayer: 3,
        reason: 'User requested deep thinking — all layers enabled',
        disabled: [],
        budgetRemaining,
      }
    }

    // Check Layer 3 gates
    let maxLayer: ArbiterLayer = 3

    if (
      budgetRemaining < this.config.layer3BudgetThreshold ||
      avgLatency > this.config.layer3LatencyThreshold ||
      state.turnCount > this.config.maxTurnsForLayer3
    ) {
      maxLayer = 2
      disabled.push(...LAYER_3_SUBSYSTEMS)

      if (budgetRemaining < this.config.layer3BudgetThreshold) {
        disabled.push(`budget_low(${(budgetRemaining * 100).toFixed(0)}%)`)
      }
      if (avgLatency > this.config.layer3LatencyThreshold) {
        disabled.push(`latency_high(${avgLatency.toFixed(0)}ms)`)
      }
      if (state.turnCount > this.config.maxTurnsForLayer3) {
        disabled.push(`turns_exceeded(${state.turnCount})`)
      }
    }

    // Check Layer 2 gates
    if (budgetRemaining < this.config.layer2BudgetThreshold ||
        avgLatency > this.config.layer2LatencyThreshold) {
      maxLayer = 1
      disabled.push('agent_spawning', 'cron_scheduling', 'task_management')
    }

    // Check Layer 1 gates
    if (budgetRemaining < this.config.layer1BudgetThreshold) {
      maxLayer = 0
      disabled.push('skills_loading', 'web_search', 'mcp', 'sessions')
    }

    const reasons: string[] = []
    if (maxLayer < 3) reasons.push(`budget: ${(budgetRemaining * 100).toFixed(0)}%`)
    if (avgLatency > 0) reasons.push(`latency: ${avgLatency.toFixed(0)}ms`)
    reasons.push(`turns: ${state.turnCount}`)

    return {
      maxLayer,
      reason: maxLayer === 3
        ? 'All layers enabled'
        : `Restricted to Layer ${maxLayer} (${reasons.join(', ')})`,
      disabled,
      budgetRemaining,
    }
  }

  /**
   * Filter a tool list based on the current arbiter decision.
   */
  filterTools<T extends { name: string }>(tools: T[], decision: ArbiterDecision): T[] {
    return tools.filter((tool) => {
      const layer = TOOL_LAYERS[tool.name] ?? 1 // Default unknown tools to Layer 1
      return layer <= decision.maxLayer
    })
  }

  /**
   * Get the layer for a specific tool.
   */
  getToolLayer(toolName: string): ArbiterLayer {
    return TOOL_LAYERS[toolName] ?? 1
  }

  /**
   * Check if a subsystem is enabled given the current decision.
   */
  isSubsystemEnabled(subsystem: string, decision: ArbiterDecision): boolean {
    return !decision.disabled.includes(subsystem)
  }

  /**
   * Generate system prompt additions based on the arbiter state.
   * Appended to the system prompt to guide model behavior.
   */
  systemPromptGuidance(decision: ArbiterDecision): string {
    if (decision.maxLayer === 3) return ''

    const lines = [`[ARBITER: ${decision.reason}]`]

    if (decision.maxLayer <= 2) {
      lines.push('- Learning loop disabled: do NOT create/update skills this turn')
      lines.push('- Skip trajectory saving')
    }
    if (decision.maxLayer <= 1) {
      lines.push('- Agent spawning disabled: handle tasks directly')
      lines.push('- Cron scheduling disabled')
    }
    if (decision.maxLayer === 0) {
      lines.push('- CRITICAL: Minimal budget remaining. Use only core tools.')
      lines.push('- Complete the current task as efficiently as possible.')
    }

    return lines.join('\n')
  }
}

// ── Convenience ───────────────────────────────────────────────────────────

let _defaultArbiter: Arbiter | null = null

export function getArbiter(config?: Partial<ArbiterConfig>): Arbiter {
  if (!_defaultArbiter) {
    _defaultArbiter = new Arbiter(config)
  }
  return _defaultArbiter
}
