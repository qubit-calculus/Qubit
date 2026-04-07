import { randomUUID } from 'node:crypto'
import type { Skill } from './index.js'
import type { HealResult, HealConfig } from './types.js'
import type { Critic } from './critic.js'
import type { SkillManager } from './skill-manager.js'
import type { ModelInfo, Message } from '@qubit/core'

// ── SkillHealer — Auto-repair agent for failed skills ───────────────────
//
// When a skill fails at runtime, SkillHealer builds a repair prompt with the
// error + source code + task description, calls an LLM for a fix, verifies
// via Critic, and re-registers with a version bump. Max 3 attempts.
//
// Reference: hermes-agent/run_agent.py:2896+ (_repair_tool_call pattern)
// Reference: openclaw/src/infra/retry.ts (retryAsync pattern)
// Reference: hermes-agent/tools/skills_guard.py:82-291 (THREAT_PATTERNS)

export type RepairQueryFn = (model: ModelInfo, messages: Message[]) => Promise<string>

const DEFAULT_CONFIG: HealConfig = { maxAttempts: 3 }
const MAX_ERROR_CHARS = 10_000

/** Strip system/instruction/human tags to prevent prompt injection (R-06) */
function sanitizeError(error: string): string {
  return error
    .replace(/<system[^>]*>[\s\S]*?<\/system>/gi, '[REDACTED]')
    .replace(/<instruction[^>]*>[\s\S]*?<\/instruction>/gi, '[REDACTED]')
    .replace(/<human[^>]*>[\s\S]*?<\/human>/gi, '[REDACTED]')
    .slice(0, MAX_ERROR_CHARS)
}

function buildRepairPrompt(
  skill: Skill,
  error: string,
  taskDescription: string,
  previousSuggestions?: string[],
): string {
  let prompt = `The following TypeScript skill failed at runtime. Fix the code.

Skill name: ${skill.name}
Original code:
\`\`\`
${skill.code}
\`\`\`
Runtime error: ${error}
Original task: ${taskDescription}

Return ONLY the fixed TypeScript code.`

  if (previousSuggestions?.length) {
    prompt += `\n\nPrevious repair attempt was rejected. Reviewer suggestions:\n${previousSuggestions.map((s) => `- ${s}`).join('\n')}`
  }
  return prompt
}

export class SkillHealer {
  private readonly queryFn: RepairQueryFn
  private readonly critic: Critic
  private readonly skillManager: SkillManager
  private readonly config: HealConfig

  constructor(
    queryFn: RepairQueryFn,
    critic: Critic,
    skillManager: SkillManager,
    config?: Partial<HealConfig>,
  ) {
    this.queryFn = queryFn
    this.critic = critic
    this.skillManager = skillManager
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  async heal(skill: Skill, runtimeError: string, taskDescription: string): Promise<HealResult> {
    const correlationId = randomUUID()
    const sanitizedError = sanitizeError(runtimeError)
    const errors: string[] = []
    let previousSuggestions: string[] | undefined

    console.log(
      `[Healing] Skill ${skill.name} v${skill.version} failed: ${sanitizedError.slice(0, 200)}. Correlation: ${correlationId}`,
    )

    const repairModel: ModelInfo = {
      id: this.config.repairModelId ?? 'claude-sonnet-4-6',
      provider: 'anthropic',
      name: this.config.repairModelId ?? 'claude-sonnet-4-6',
      contextWindow: 200_000,
      maxOutput: 16_384,
    }

    for (let attempt = 1; attempt <= this.config.maxAttempts; attempt++) {
      try {
        const prompt = buildRepairPrompt(skill, sanitizedError, taskDescription, previousSuggestions)
        const messages: Message[] = [{ role: 'user', content: prompt }]
        const repairedCode = await this.queryFn(repairModel, messages)

        const verdict = await this.critic.evaluate(
          repairedCode,
          `Verify this repaired skill works correctly for: ${taskDescription}`,
        )

        if (verdict.pass) {
          const repairedSkill: Skill = {
            ...skill,
            code: repairedCode,
            version: (skill.version ?? 0) + 1,
          }
          await this.skillManager.registerSkill(repairedSkill)
          console.log(`[Healing] Skill ${skill.name} healed at attempt ${attempt}. Correlation: ${correlationId}`)
          return { healed: true, attempts: attempt, repairedSkill, correlationId, errors }
        }

        const msg = `Attempt ${attempt}: critic rejected — ${verdict.reasoning}`
        errors.push(msg)
        previousSuggestions = verdict.suggestions
        console.log(`[Healing] ${msg}. Correlation: ${correlationId}`)
      } catch (err) {
        const msg = `Attempt ${attempt}: ${err instanceof Error ? err.message : String(err)}`
        errors.push(msg)
        console.log(`[Healing] ${msg}. Correlation: ${correlationId}`)
      }
    }

    console.log(`[Healing] Skill ${skill.name} healing exhausted after ${this.config.maxAttempts} attempts. Correlation: ${correlationId}`)
    return { healed: false, attempts: this.config.maxAttempts, correlationId, errors }
  }
}
