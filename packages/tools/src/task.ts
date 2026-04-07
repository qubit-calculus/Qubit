/**
 * Task Tool — Background task management.
 *
 * Ported from claude-code-main/src/tools/TaskCreateTool + TaskGetTool + TaskListTool +
 * TaskStopTool + TaskOutputTool. Unified into one tool with action parameter.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import { randomUUID } from 'node:crypto'

// ── Types ──────────────────────────────────────────────────────────────────

export type TaskStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'

export interface TaskRecord {
  id: string
  subject: string
  description: string
  status: TaskStatus
  activeForm?: string
  metadata?: Record<string, unknown>
  owner?: string
  createdAt: number
  updatedAt: number
  output?: string
  error?: string
}

// ── Task Store ─────────────────────────────────────────────────────────────

class TaskStore {
  private tasks = new Map<string, TaskRecord>()

  create(opts: {
    subject: string
    description: string
    activeForm?: string
    metadata?: Record<string, unknown>
    owner?: string
  }): TaskRecord {
    const task: TaskRecord = {
      id: randomUUID().slice(0, 8),
      subject: opts.subject,
      description: opts.description,
      status: 'pending',
      activeForm: opts.activeForm,
      metadata: opts.metadata,
      owner: opts.owner,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    this.tasks.set(task.id, task)
    return task
  }

  get(id: string): TaskRecord | undefined {
    return this.tasks.get(id)
  }

  list(status?: TaskStatus): TaskRecord[] {
    const all = [...this.tasks.values()]
    if (status) return all.filter((t) => t.status === status)
    return all.sort((a, b) => b.updatedAt - a.updatedAt)
  }

  update(id: string, updates: Partial<TaskRecord>): TaskRecord | undefined {
    const task = this.tasks.get(id)
    if (!task) return undefined
    Object.assign(task, updates, { updatedAt: Date.now() })
    return task
  }

  delete(id: string): boolean {
    return this.tasks.delete(id)
  }
}

const _store = new TaskStore()
export function getTaskStore(): TaskStore {
  return _store
}

// ── Task Tool ──────────────────────────────────────────────────────────────

const taskSchema = z.object({
  action: z.enum(['create', 'get', 'list', 'update', 'stop', 'output']).describe('Action to perform'),
  id: z.string().optional().describe('Task ID (for get/update/stop/output)'),
  subject: z.string().optional().describe('Task title (for create)'),
  description: z.string().optional().describe('Task description (for create/update)'),
  activeForm: z.string().optional().describe('Present continuous form for spinner (for create)'),
  status: z.enum(['pending', 'running', 'completed', 'failed', 'cancelled']).optional()
    .describe('New status (for update) or filter (for list)'),
  metadata: z.record(z.unknown()).optional().describe('Arbitrary metadata'),
})

export class TaskTool extends BaseTool<typeof taskSchema> {
  readonly name = 'task'
  readonly description = `Manage background tasks. Create, track, update, and stop tasks.

Actions:
- create: Create a new task (requires subject and description)
- get: Get task details by ID
- list: List all tasks (optionally filter by status)
- update: Update task status/description
- stop: Cancel a running task
- output: Get a task's output`
  readonly inputSchema = taskSchema
  readonly permission = 'default' as const

  async execute(
    input: z.infer<typeof taskSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    const store = getTaskStore()

    switch (input.action) {
      case 'create': {
        if (!input.subject || !input.description) {
          return this.err('create requires both subject and description')
        }
        const task = store.create({
          subject: input.subject,
          description: input.description,
          activeForm: input.activeForm,
          metadata: input.metadata,
        })
        return this.ok(JSON.stringify({ task: { id: task.id, subject: task.subject } }))
      }

      case 'get': {
        if (!input.id) return this.err('get requires an id')
        const task = store.get(input.id)
        if (!task) return this.err(`Task '${input.id}' not found`)
        return this.ok(JSON.stringify(task, null, 2))
      }

      case 'list': {
        const tasks = store.list(input.status as TaskStatus | undefined)
        if (tasks.length === 0) return this.ok('No tasks found.')
        const lines = tasks.map((t) =>
          `[${t.status}] ${t.id}: ${t.subject}`
        )
        return this.ok(lines.join('\n'))
      }

      case 'update': {
        if (!input.id) return this.err('update requires an id')
        const updates: Partial<TaskRecord> = {}
        if (input.status) updates.status = input.status
        if (input.description) updates.description = input.description
        const task = store.update(input.id, updates)
        if (!task) return this.err(`Task '${input.id}' not found`)
        return this.ok(`Task ${input.id} updated: ${task.status}`)
      }

      case 'stop': {
        if (!input.id) return this.err('stop requires an id')
        const task = store.update(input.id, { status: 'cancelled' })
        if (!task) return this.err(`Task '${input.id}' not found`)
        return this.ok(`Task ${input.id} cancelled.`)
      }

      case 'output': {
        if (!input.id) return this.err('output requires an id')
        const task = store.get(input.id)
        if (!task) return this.err(`Task '${input.id}' not found`)
        return this.ok(task.output ?? '(no output yet)')
      }

      default:
        return this.err(`Unknown action: ${input.action}`)
    }
  }
}
