import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { SkillSchema, type Skill } from './index.js'
import type { CriticVerdict, DistillerResult } from './types.js'
import type { Message } from '@qubit/core'

// ── Distiller — Extract Reusable Skills from Successful Traces ───────────
//
// Takes a worker execution trace + critic approval and produces a Skill object.
// The Skill contains executable TypeScript with a Zod input schema.
//
// Reference: Hermes agent observer pattern — captures successful patterns
// and extracts generic tools.

/** Function that queries an LLM — same decoupled pattern as Critic */
export type DistillerQueryFn = (messages: Message[]) => Promise<string>

const MAX_WORKER_OUTPUT_CHARS = 100_000

/** Strip tags that could inject instructions into the distiller prompt */
function sanitizeForPrompt(text: string): string {
  return text
    .replace(/<system[^>]*>[\s\S]*?<\/system>/gi, '[REDACTED]')
    .replace(/<instruction[^>]*>[\s\S]*?<\/instruction>/gi, '[REDACTED]')
    .slice(0, MAX_WORKER_OUTPUT_CHARS)
}

/** Schema for the raw distiller LLM output (before we add id/version/createdAt) */
const DistillerOutputSchema = z.object({
  name: z.string(),
  description: z.string(),
  code: z.string(),
  inputSchema: z.record(z.unknown()),
  examples: z.array(z.string()),
})

export class Distiller {
  private readonly queryFn: DistillerQueryFn

  constructor(queryFn: DistillerQueryFn) {
    this.queryFn = queryFn
  }

  async distill(
    workerOutput: string,
    verdict: CriticVerdict,
    taskDescription: string,
  ): Promise<DistillerResult> {
    // Short-circuit: critic rejected — no distillation
    if (!verdict.pass) {
      return {
        skill: null,
        wasDistilled: false,
        reason: `Critic rejected: ${verdict.reasoning}`,
      }
    }

    const sanitized = sanitizeForPrompt(workerOutput)
    const suggestionsBlock = verdict.suggestions.length > 0
      ? `\nCritic suggestions to incorporate:\n${verdict.suggestions.map(s => `- ${s}`).join('\n')}`
      : ''

    const messages: Message[] = [
      {
        role: 'user',
        content: `Extract a reusable TypeScript tool from this execution trace.

TASK: ${taskDescription}
${suggestionsBlock}

EXECUTION TRACE:
${sanitized}

Output ONLY valid JSON (no markdown fences):
{
  "name": "snake_case_tool_name",
  "description": "What this tool does",
  "code": "Full TypeScript code with Zod input schema and execute function",
  "inputSchema": { "type": "object", "properties": { ... } },
  "examples": ["usage example 1", "usage example 2"]
}`,
      },
    ]

    try {
      const raw = await this.queryFn(messages)
      const jsonMatch = raw.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        return { skill: null, wasDistilled: false, reason: 'Failed to parse distiller output: no JSON found' }
      }

      const parsed = DistillerOutputSchema.parse(JSON.parse(jsonMatch[0]))

      const skill: Skill = {
        id: randomUUID(),
        name: parsed.name,
        description: parsed.description,
        code: parsed.code,
        inputSchema: parsed.inputSchema,
        examples: parsed.examples,
        version: 1,
        createdAt: new Date(),
      }

      // Validate against full SkillSchema
      SkillSchema.parse(skill)

      return { skill, wasDistilled: true, reason: 'Successfully distilled' }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      return { skill: null, wasDistilled: false, reason: `Failed to parse distiller output: ${message}` }
    }
  }
}
