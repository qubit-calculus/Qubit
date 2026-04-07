import { z } from 'zod'

// ── Skill Schema (must be defined before re-exports that depend on it) ───

export const SkillSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  code: z.string(),
  inputSchema: z.record(z.unknown()),
  examples: z.array(z.string()),
  version: z.number().default(1),
  createdAt: z.date().default(() => new Date()),
})

export type Skill = z.infer<typeof SkillSchema>

// ── Module Re-exports ────────────────────────────────────────────────────

export * from './types.js'
export * from './critic.js'
export * from './distiller.js'
export * from './ensemble.js'
export * from './skill-manager.js'
export * from './arbiter.js'
export * from './trajectory.js'
export * from './memory-store.js'
export * from './context-compressor.js'
export * from './healer.js'

// ── LearningEngine — Top-level orchestration ─────────────────────────────

import type { EnsembleOrchestrator } from './ensemble.js'
import type { SkillManager } from './skill-manager.js'
import type { Arbiter, ArbiterState } from './arbiter.js'
import type { EnsembleTrace } from './types.js'

export class LearningEngine {
  private readonly ensemble: EnsembleOrchestrator
  private readonly skillManager: SkillManager
  private readonly arbiter: Arbiter

  constructor(
    ensemble: EnsembleOrchestrator,
    skillManager: SkillManager,
    arbiter: Arbiter,
  ) {
    this.ensemble = ensemble
    this.skillManager = skillManager
    this.arbiter = arbiter
  }

  /**
   * Observe a completed worker output and trigger the ensemble pipeline.
   * Returns the trace if ensemble ran, null if disabled by Arbiter.
   */
  async observe(
    sessionId: string,
    workerOutput: string,
    taskDescription: string,
    arbiterState: ArbiterState,
  ): Promise<EnsembleTrace | null> {
    const decision = this.arbiter.evaluate(arbiterState)

    if (!this.ensemble.isEnabled(decision)) {
      console.log('[Learning] Ensemble disabled (Layer < 3)')
      return null
    }

    const trace = await this.ensemble.run(workerOutput, taskDescription, sessionId)

    // Auto-register distilled skill
    if (trace.distillerResult?.wasDistilled && trace.distillerResult.skill) {
      await this.skillManager.registerSkill(trace.distillerResult.skill)
    }

    return trace
  }

  /**
   * Search for skills matching a query.
   */
  async findSkills(query: string): Promise<Skill[]> {
    return this.skillManager.findSkill(query)
  }
}
