/**
 * Cron Tool — Schedule background tasks with cron expressions.
 *
 * Ported from hermes-agent/tools/cronjob_tools.py and picoclaw/pkg/tools/cron.go.
 * Supports create/list/update/pause/resume/run/remove actions.
 * Includes prompt injection detection from hermes.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import { randomUUID } from 'node:crypto'

// ── Types ──────────────────────────────────────────────────────────────────

export interface CronJob {
  id: string
  name: string
  prompt: string
  schedule: string
  repeat: 'forever' | 'once' | number
  deliver: string
  enabled: boolean
  pauseReason?: string
  model?: string
  provider?: string
  skills?: string[]
  createdAt: number
  lastRunAt?: number
  nextRunAt?: number
  runCount: number
  origin?: { platform?: string; chatId?: string }
}

// ── Security: Prompt injection scanning (from hermes) ──────────────────────

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous\s+)?instructions/i,
  /disregard\s+(all\s+)?(previous\s+)?rules/i,
  /you\s+are\s+now\s+(a|an)\s+/i,
  /forget\s+(everything|all|your\s+instructions)/i,
  /override\s+(your\s+)?(safety|instructions|rules)/i,
  /\bssh\b.*\b(backdoor|reverse.?shell)\b/i,
  /\bcurl\b.*\|.*\bsh\b/i,
  /\bwget\b.*\|.*\bsh\b/i,
  /\brm\s+-rf\s+\//i,
  /\b(exfil|exfiltrate)\b/i,
  /eval\s*\(\s*atob/i,
  /\bchmod\s+[0-7]*[7]\s/i,
  /\b(nc|netcat|ncat)\b.*\b(-e|-c)\b/i,
  /base64\s+(-d|--decode).*\|\s*(sh|bash)/i,
  /\biptables\b.*\b(-A|--append)\b/i,
]

// Invisible Unicode detection (hermes zero-width exfiltration check)
const INVISIBLE_UNICODE = /[\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\ufffe\uffff]/

function scanForThreats(prompt: string): string | null {
  if (INVISIBLE_UNICODE.test(prompt)) {
    return 'Prompt contains invisible Unicode characters (potential injection/exfiltration)'
  }
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(prompt)) {
      return `Prompt matches threat pattern: ${pattern.source}`
    }
  }
  return null
}

// ── Job Store (in-memory, serializable) ────────────────────────────────────

class CronJobStore {
  private jobs = new Map<string, CronJob>()

  create(job: CronJob): void {
    this.jobs.set(job.id, job)
  }

  get(id: string): CronJob | undefined {
    return this.jobs.get(id)
  }

  list(includeDisabled = false): CronJob[] {
    const all = [...this.jobs.values()]
    return includeDisabled ? all : all.filter((j) => j.enabled)
  }

  update(id: string, updates: Partial<CronJob>): CronJob | undefined {
    const job = this.jobs.get(id)
    if (!job) return undefined
    Object.assign(job, updates)
    return job
  }

  remove(id: string): boolean {
    return this.jobs.delete(id)
  }
}

const _store = new CronJobStore()
export function getCronJobStore(): CronJobStore {
  return _store
}

// ── Cron Tool ──────────────────────────────────────────────────────────────

const cronSchema = z.object({
  action: z.enum(['create', 'list', 'update', 'pause', 'resume', 'run', 'remove'])
    .describe('Cron action to perform'),
  job_id: z.string().optional().describe('Job ID (for update/pause/resume/run/remove)'),
  prompt: z.string().optional().describe('The prompt to execute on schedule'),
  schedule: z.string().optional().describe(
    'Cron expression (e.g., "*/5 * * * *" for every 5 min) or interval (e.g., "every 1h")'
  ),
  name: z.string().optional().describe('Human-readable job name'),
  repeat: z.union([z.literal('forever'), z.literal('once'), z.number()]).optional()
    .describe('How many times to run: "forever", "once", or a number'),
  deliver: z.string().optional().default('origin')
    .describe('Where to deliver results: origin, local, telegram, discord, slack, whatsapp, email'),
  model: z.string().optional().describe('Model override for this job'),
  provider: z.string().optional().describe('Provider override for this job'),
  skills: z.array(z.string()).optional().describe('Skills to load before executing'),
  reason: z.string().optional().describe('Reason for pausing'),
  include_disabled: z.boolean().optional().default(false),
})

export class CronTool extends BaseTool<typeof cronSchema> {
  readonly name = 'cron'
  readonly description = `Schedule and manage cron jobs. Jobs run on a schedule and deliver results
to the specified channel (origin, telegram, discord, etc.).

Actions:
- create: Schedule a new job (requires prompt and schedule)
- list: List all scheduled jobs
- update: Modify an existing job
- pause: Pause a job with optional reason
- resume: Resume a paused job
- run: Manually trigger a job immediately
- remove: Delete a job

Schedule formats:
- Cron: "*/5 * * * *" (every 5 minutes), "0 9 * * MON-FRI" (9 AM weekdays)
- Interval: "every 30m", "every 2h", "every 1d"
- One-shot: "at 14:30", "at 2025-12-25T00:00"`
  readonly inputSchema = cronSchema
  readonly permission = 'default' as const

  async execute(
    input: z.infer<typeof cronSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    const store = getCronJobStore()

    switch (input.action) {
      case 'create': {
        if (!input.prompt) return this.err('create requires a prompt')
        if (!input.schedule) return this.err('create requires a schedule')

        // Security: scan prompt for injection
        const threat = scanForThreats(input.prompt)
        if (threat) {
          return this.err(`SECURITY: Cron job rejected — ${threat}`)
        }

        const job: CronJob = {
          id: randomUUID().slice(0, 8),
          name: input.name ?? input.prompt.slice(0, 40),
          prompt: input.prompt,
          schedule: input.schedule,
          repeat: input.repeat ?? 'forever',
          deliver: input.deliver ?? 'origin',
          enabled: true,
          model: input.model,
          provider: input.provider,
          skills: input.skills,
          createdAt: Date.now(),
          runCount: 0,
          origin: {
            platform: process.env.QUBIT_SESSION_PLATFORM,
            chatId: process.env.QUBIT_SESSION_CHAT_ID,
          },
        }

        store.create(job)
        return this.ok(JSON.stringify({
          success: true,
          job_id: job.id,
          name: job.name,
          schedule: job.schedule,
          repeat: job.repeat,
        }))
      }

      case 'list': {
        const jobs = store.list(input.include_disabled)
        if (jobs.length === 0) return this.ok('No cron jobs scheduled.')
        const lines = jobs.map((j) => {
          const status = j.enabled ? '✓' : `⏸ (${j.pauseReason ?? 'paused'})`
          return `[${j.id}] ${status} ${j.name} — ${j.schedule} (ran ${j.runCount}x)`
        })
        return this.ok(lines.join('\n'))
      }

      case 'update': {
        if (!input.job_id) return this.err('update requires job_id')
        const updates: Partial<CronJob> = {}
        if (input.prompt) {
          const threat = scanForThreats(input.prompt)
          if (threat) return this.err(`SECURITY: Update rejected — ${threat}`)
          updates.prompt = input.prompt
        }
        if (input.schedule) updates.schedule = input.schedule
        if (input.name) updates.name = input.name
        if (input.repeat !== undefined) updates.repeat = input.repeat
        if (input.deliver) updates.deliver = input.deliver
        if (input.model) updates.model = input.model
        if (input.skills) updates.skills = input.skills

        const job = store.update(input.job_id, updates)
        if (!job) return this.err(`Job '${input.job_id}' not found`)
        return this.ok(`Job ${input.job_id} updated.`)
      }

      case 'pause': {
        if (!input.job_id) return this.err('pause requires job_id')
        const job = store.update(input.job_id, {
          enabled: false,
          pauseReason: input.reason ?? 'manually paused',
        })
        if (!job) return this.err(`Job '${input.job_id}' not found`)
        return this.ok(`Job ${input.job_id} paused.`)
      }

      case 'resume': {
        if (!input.job_id) return this.err('resume requires job_id')
        const job = store.update(input.job_id, { enabled: true, pauseReason: undefined })
        if (!job) return this.err(`Job '${input.job_id}' not found`)
        return this.ok(`Job ${input.job_id} resumed.`)
      }

      case 'run': {
        if (!input.job_id) return this.err('run requires job_id')
        const job = store.get(input.job_id)
        if (!job) return this.err(`Job '${input.job_id}' not found`)
        store.update(input.job_id, { lastRunAt: Date.now(), runCount: job.runCount + 1 })
        return this.ok(`Job ${input.job_id} triggered. Prompt: ${job.prompt.slice(0, 100)}`)
      }

      case 'remove': {
        if (!input.job_id) return this.err('remove requires job_id')
        if (!store.remove(input.job_id)) return this.err(`Job '${input.job_id}' not found`)
        return this.ok(`Job ${input.job_id} removed.`)
      }

      default:
        return this.err(`Unknown action: ${input.action}`)
    }
  }
}
