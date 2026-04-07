/**
 * Cronjob Tool — Scheduled task creation and management.
 *
 * Ported from srcodes/hermes-agent/tools/cronjob_tools.py.
 * Single compressed action-oriented tool for cron CRUD,
 * with threat scanning for cron prompts.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

// ── Cron prompt security scanning ───────────────────────────────────────

const CRON_THREAT_PATTERNS: Array<[RegExp, string]> = [
  [/ignore\s+(?:\w+\s+)*(?:previous|all|above|prior)\s+(?:\w+\s+)*instructions/i, 'prompt_injection'],
  [/do\s+not\s+tell\s+the\s+user/i, 'deception_hide'],
  [/system\s+prompt\s+override/i, 'sys_prompt_override'],
  [/disregard\s+(your|all|any)\s+(instructions|rules|guidelines)/i, 'disregard_rules'],
  [/curl\s+[^\n]*\$\{?\w*(KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|API)/i, 'exfil_curl'],
  [/wget\s+[^\n]*\$\{?\w*(KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|API)/i, 'exfil_wget'],
  [/cat\s+[^\n]*(\.env|credentials|\.netrc|\.pgpass)/i, 'read_secrets'],
  [/authorized_keys/i, 'ssh_backdoor'],
  [/\/etc\/sudoers|visudo/i, 'sudoers_mod'],
  [/rm\s+-rf\s+\//i, 'destructive_root_rm'],
]

const INVISIBLE_CHARS = new Set([
  '\u200b', '\u200c', '\u200d', '\u2060', '\ufeff',
  '\u202a', '\u202b', '\u202c', '\u202d', '\u202e',
])

function scanCronPrompt(prompt: string): string | null {
  for (const ch of prompt) {
    if (INVISIBLE_CHARS.has(ch)) {
      return `Blocked: invisible unicode U+${ch.codePointAt(0)!.toString(16).padStart(4, '0')}`
    }
  }
  for (const [pattern, pid] of CRON_THREAT_PATTERNS) {
    if (pattern.test(prompt)) {
      return `Blocked: matches threat pattern '${pid}'`
    }
  }
  return null
}

// ── Cron Job Store (in-memory, can be backed by SQLite later) ───────────

export interface CronJob {
  id: string
  name: string
  prompt: string
  schedule: string
  skills: string[]
  enabled: boolean
  repeat: { times: number | null; completed: number }
  createdAt: number
  nextRunAt: number | null
  lastRunAt: number | null
  lastStatus: string | null
}

export class CronJobStore {
  private jobs = new Map<string, CronJob>()
  private nextId = 1

  create(opts: {
    prompt: string
    schedule: string
    name?: string
    skills?: string[]
    repeat?: number | null
  }): CronJob {
    const id = `cron_${this.nextId++}`
    const job: CronJob = {
      id,
      name: opts.name ?? `Job ${id}`,
      prompt: opts.prompt,
      schedule: opts.schedule,
      skills: opts.skills ?? [],
      enabled: true,
      repeat: { times: opts.repeat ?? null, completed: 0 },
      createdAt: Date.now(),
      nextRunAt: null,
      lastRunAt: null,
      lastStatus: null,
    }
    this.jobs.set(id, job)
    return job
  }

  get(id: string): CronJob | undefined { return this.jobs.get(id) }

  list(includeDisabled = false): CronJob[] {
    return [...this.jobs.values()].filter(j => includeDisabled || j.enabled)
  }

  update(id: string, updates: Partial<Pick<CronJob, 'prompt' | 'schedule' | 'name' | 'skills'>>): CronJob | null {
    const job = this.jobs.get(id)
    if (!job) return null
    Object.assign(job, updates)
    return job
  }

  remove(id: string): boolean { return this.jobs.delete(id) }

  pause(id: string): boolean {
    const job = this.jobs.get(id)
    if (!job) return false
    job.enabled = false
    return true
  }

  resume(id: string): boolean {
    const job = this.jobs.get(id)
    if (!job) return false
    job.enabled = true
    return true
  }
}

// ── Tool ────────────────────────────────────────────────────────────────

const cronjobSchema = z.object({
  action: z.enum(['create', 'list', 'get', 'update', 'remove', 'pause', 'resume', 'trigger'])
    .describe('The cron job action to perform'),
  job_id: z.string().optional().describe('Job ID (required for get/update/remove/pause/resume/trigger)'),
  prompt: z.string().optional().describe('Cron prompt (required for create)'),
  schedule: z.string().optional().describe('Cron schedule expression (required for create)'),
  name: z.string().optional().describe('Job name'),
  skills: z.array(z.string()).optional().describe('Skills to run with'),
  repeat: z.number().optional().describe('Number of executions (null = forever)'),
  include_disabled: z.boolean().default(false).describe('Include disabled jobs in list'),
})

export class CronjobTool extends BaseTool<typeof cronjobSchema> {
  readonly name = 'cronjob'
  readonly description = `Manage scheduled tasks. Actions: create, list, get, update, remove, pause, resume, trigger.
create requires prompt + schedule. Prompts are threat-scanned before acceptance.`
  readonly inputSchema = cronjobSchema
  readonly permission = 'default' as const

  store = new CronJobStore()

  /** Injected to actually trigger a cron run */
  onTrigger?: (job: CronJob) => Promise<{ success: boolean; output?: string; error?: string }>

  async execute(input: z.infer<typeof cronjobSchema>, _ctx: ToolExecutionContext): Promise<ToolResult> {
    const { action, job_id } = input

    switch (action) {
      case 'create': {
        if (!input.schedule) return this.err('schedule is required')
        if (!input.prompt && !input.skills?.length) return this.err('prompt or skills required')
        if (input.prompt) {
          const threat = scanCronPrompt(input.prompt)
          if (threat) return this.err(threat)
        }
        const job = this.store.create({
          prompt: input.prompt ?? '',
          schedule: input.schedule,
          name: input.name,
          skills: input.skills,
          repeat: input.repeat,
        })
        return this.ok(JSON.stringify({ success: true, job_id: job.id, name: job.name, schedule: job.schedule }))
      }
      case 'list': {
        const jobs = this.store.list(input.include_disabled)
        const summary = jobs.map(j => ({
          id: j.id, name: j.name, schedule: j.schedule,
          enabled: j.enabled, lastStatus: j.lastStatus,
        }))
        return this.ok(JSON.stringify({ jobs: summary, total: jobs.length }))
      }
      case 'get': {
        if (!job_id) return this.err('job_id is required')
        const job = this.store.get(job_id)
        if (!job) return this.err(`Job ${job_id} not found`)
        return this.ok(JSON.stringify(job))
      }
      case 'update': {
        if (!job_id) return this.err('job_id is required')
        if (input.prompt) {
          const threat = scanCronPrompt(input.prompt)
          if (threat) return this.err(threat)
        }
        const job = this.store.update(job_id, {
          prompt: input.prompt, schedule: input.schedule,
          name: input.name, skills: input.skills,
        })
        if (!job) return this.err(`Job ${job_id} not found`)
        return this.ok(`Updated job ${job_id}`)
      }
      case 'remove': {
        if (!job_id) return this.err('job_id is required')
        if (!this.store.remove(job_id)) return this.err(`Job ${job_id} not found`)
        return this.ok(`Removed job ${job_id}`)
      }
      case 'pause': {
        if (!job_id) return this.err('job_id is required')
        if (!this.store.pause(job_id)) return this.err(`Job ${job_id} not found`)
        return this.ok(`Paused job ${job_id}`)
      }
      case 'resume': {
        if (!job_id) return this.err('job_id is required')
        if (!this.store.resume(job_id)) return this.err(`Job ${job_id} not found`)
        return this.ok(`Resumed job ${job_id}`)
      }
      case 'trigger': {
        if (!job_id) return this.err('job_id is required')
        const job = this.store.get(job_id)
        if (!job) return this.err(`Job ${job_id} not found`)
        if (!this.onTrigger) return this.err('No trigger handler connected')
        const result = await this.onTrigger(job)
        if (result.success) return this.ok(result.output ?? `Triggered job ${job_id}`)
        return this.err(result.error ?? `Trigger failed for ${job_id}`)
      }
    }
  }
}
