import { randomUUID } from 'node:crypto'
import type { TypedEffect } from '@qubit/core'
import type { Critic } from './critic.js'
import type { Distiller } from './distiller.js'
import type {
  EnsembleConfig,
  EnsembleTrace,
} from './types.js'
import type { ArbiterDecision } from './arbiter.js'

// ── EnsembleOrchestrator — Worker → Critic → Distiller Pipeline ──────────
//
// Sequences the full Ensemble Brain pipeline:
//   1. Worker output arrives (already produced externally)
//   2. Critic evaluates quality using independent model
//   3. On pass: Distiller extracts reusable Skill
//   4. On fail: Short-circuit — no distillation
//
// Emits TypedEffect ADTs at each stage for the Interpreter.
// Gated by Arbiter Layer 3 — disabled under budget/latency pressure.

const ENSEMBLE_MIN_LAYER = 3

export class EnsembleOrchestrator {
  private readonly config: EnsembleConfig
  private readonly critic: Critic
  private readonly distiller: Distiller
  private readonly onEffect?: (effect: TypedEffect) => void

  constructor(
    config: EnsembleConfig,
    critic: Critic,
    distiller: Distiller,
    onEffect?: (effect: TypedEffect) => void,
  ) {
    this.config = config
    this.critic = critic
    this.distiller = distiller
    this.onEffect = onEffect
  }

  /**
   * Run the full ensemble pipeline on a worker's output.
   * Returns a complete EnsembleTrace with all phase results.
   */
  async run(
    workerOutput: string,
    taskDescription: string,
    sessionId: string,
  ): Promise<EnsembleTrace> {
    const traceId = randomUUID()

    const trace: EnsembleTrace = {
      id: traceId,
      sessionId,
      phase: 'worker',
      workerOutput,
      startedAt: new Date(),
    }

    // ── Phase 1: Critic evaluation ──────────────────────────────────────
    this.emit({ type: 'Log', level: 'info', message: '[Ensemble] Starting critic evaluation...' })
    this.emit({
      type: 'CallCritic',
      traceId,
      workerOutput,
      criticModelId: this.config.criticModelId,
    })

    const verdict = await this.critic.evaluate(workerOutput, taskDescription)
    trace.phase = 'critic'
    trace.criticVerdict = verdict

    // Short-circuit on critic rejection
    if (!verdict.pass) {
      this.emit({
        type: 'Log',
        level: 'warn',
        message: `[Ensemble] Critic rejected (confidence: ${verdict.confidence}): ${verdict.reasoning}`,
      })
      trace.completedAt = new Date()
      return trace
    }

    // ── Phase 2: Distillation ───────────────────────────────────────────
    this.emit({ type: 'Log', level: 'info', message: '[Ensemble] Critic passed. Starting distillation...' })
    this.emit({
      type: 'CallDistiller',
      traceId,
      workerOutput,
      criticVerdict: verdict,
    })

    const result = await this.distiller.distill(workerOutput, verdict, taskDescription)
    trace.phase = 'distiller'
    trace.distillerResult = result
    trace.completedAt = new Date()

    if (result.wasDistilled) {
      this.emit({
        type: 'Log',
        level: 'info',
        message: `[Ensemble] Distilled skill: ${result.skill!.name} (v${result.skill!.version})`,
      })
    } else {
      this.emit({
        type: 'Log',
        level: 'warn',
        message: `[Ensemble] Distillation failed: ${result.reason}`,
      })
    }

    return trace
  }

  /**
   * Check if the ensemble pipeline is enabled given the Arbiter decision.
   * Ensemble is a Layer 3 subsystem — disabled when budget or latency is constrained.
   */
  isEnabled(arbiterDecision: ArbiterDecision): boolean {
    return arbiterDecision.maxLayer >= ENSEMBLE_MIN_LAYER
  }

  private emit(effect: TypedEffect): void {
    this.onEffect?.(effect)
  }
}
