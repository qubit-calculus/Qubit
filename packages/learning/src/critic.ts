import { z } from 'zod'
import type { CriticVerdict, EnsembleConfig } from './types.js'
import type { ModelInfo, Message } from '@qubit/core'

// ── Critic — Independent Model Verification ──────────────────────────────
//
// The Critic calls a DIFFERENT model than the Worker to verify output quality.
// Follows the Hermes `_repair_tool_call()` pattern (model evaluates another
// model's output), formalized as a typed pipeline stage.

/** Function that queries an LLM — decoupled from provider internals for testability */
export type QueryFn = (model: ModelInfo, messages: Message[]) => Promise<string>

const CriticVerdictSchema = z.object({
  pass: z.boolean(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
  suggestions: z.array(z.string()),
})

const MAX_WORKER_OUTPUT_CHARS = 50_000

/** Strip tags that could inject instructions into the critic prompt */
function sanitizeForPrompt(text: string): string {
  return text
    .replace(/<system[^>]*>[\s\S]*?<\/system>/gi, '[REDACTED]')
    .replace(/<instruction[^>]*>[\s\S]*?<\/instruction>/gi, '[REDACTED]')
    .replace(/<human[^>]*>[\s\S]*?<\/human>/gi, '[REDACTED]')
    .slice(0, MAX_WORKER_OUTPUT_CHARS)
}

export class Critic {
  private readonly config: EnsembleConfig
  private readonly queryFn: QueryFn

  constructor(config: EnsembleConfig, queryFn: QueryFn) {
    this.config = config
    this.queryFn = queryFn
  }

  async evaluate(workerOutput: string, taskDescription: string): Promise<CriticVerdict> {
    const sanitized = sanitizeForPrompt(workerOutput)
    const criticModel: ModelInfo = {
      id: this.config.criticModelId,
      provider: this.config.criticModelId.split('-')[0] ?? 'unknown',
      name: this.config.criticModelId,
      contextWindow: 200_000,
      maxOutput: 16_384,
    }

    const messages: Message[] = [
      {
        role: 'user',
        content: `You are a code/task reviewer. Evaluate the following output for correctness, completeness, and quality.

TASK: ${taskDescription}

WORKER OUTPUT:
${sanitized}

Respond with ONLY valid JSON (no markdown fences):
{ "pass": boolean, "confidence": number_0_to_1, "reasoning": "string", "suggestions": ["string"] }`,
      },
    ]

    let lastError: string | null = null
    const maxRetries = this.config.maxCriticRetries ?? 2

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const raw = await this.queryFn(criticModel, messages)
        const jsonMatch = raw.match(/\{[\s\S]*\}/)
        if (!jsonMatch) {
          lastError = 'No JSON object found in critic response'
          continue
        }

        const parsed = CriticVerdictSchema.parse(JSON.parse(jsonMatch[0]))

        const verdict: CriticVerdict = {
          ...parsed,
          modelUsed: this.config.criticModelId,
        }

        // Enforce minimum confidence threshold
        if (verdict.pass && verdict.confidence < (this.config.minConfidence ?? 0.7)) {
          verdict.pass = false
          verdict.reasoning = `Confidence ${verdict.confidence} below threshold ${this.config.minConfidence ?? 0.7}. ${verdict.reasoning}`
        }

        return verdict
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err)
      }
    }

    // All retries exhausted — return fail verdict
    return {
      pass: false,
      confidence: 0,
      reasoning: `Critic failed after ${maxRetries + 1} attempts: ${lastError}`,
      suggestions: [],
      modelUsed: this.config.criticModelId,
    }
  }
}
