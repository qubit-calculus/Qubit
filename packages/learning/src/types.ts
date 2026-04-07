import type { Skill } from './index.js'

// ── Self-Healing Pipeline Types ─────────────────────────────────────────

export interface HealResult {
  healed: boolean
  attempts: number
  repairedSkill?: Skill
  correlationId: string
  errors: string[]
}

export interface HealConfig {
  maxAttempts: number
  repairModelId?: string
}

// ── Ensemble Brain Pipeline Types ────────────────────────────────────────

export type EnsemblePhase = 'worker' | 'critic' | 'distiller'

export interface CriticVerdict {
  pass: boolean
  /** Confidence score 0-1 */
  confidence: number
  reasoning: string
  suggestions: string[]
  /** Which model produced this verdict */
  modelUsed: string
}

export interface DistillerResult {
  skill: Skill | null
  wasDistilled: boolean
  reason: string
}

export interface EnsembleConfig {
  criticModelId: string
  workerModelId: string
  distillerModelId?: string
  /** Max retries on critic JSON parse failure (default: 2) */
  maxCriticRetries: number
  /** Minimum confidence to accept a passing verdict (default: 0.7) */
  minConfidence: number
}

export interface EnsembleTrace {
  id: string
  sessionId: string
  phase: EnsemblePhase
  workerOutput: string
  criticVerdict?: CriticVerdict
  distillerResult?: DistillerResult
  startedAt: Date
  completedAt?: Date
}
