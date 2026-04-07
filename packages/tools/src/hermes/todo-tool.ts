/**
 * Todo Tool — In-memory task tracking for session decomposition.
 *
 * Ported from srcodes/hermes-agent/tools/todo_tool.py.
 * Maintains an ordered task list (per-session) for tracking progress.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

const VALID_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'] as const
type TodoStatus = (typeof VALID_STATUSES)[number]

export interface TodoItem {
  id: string
  content: string
  status: TodoStatus
}

export class TodoStore {
  private _items: TodoItem[] = []

  write(todos: Array<Record<string, unknown>>, merge = false): TodoItem[] {
    if (!merge) {
      this._items = todos.map(t => this._validate(t))
    } else {
      const existing = new Map(this._items.map(i => [i.id, i]))
      for (const t of todos) {
        const id = String(t.id ?? '').trim()
        if (!id) continue
        if (existing.has(id)) {
          const item = existing.get(id)!
          if (t.content) item.content = String(t.content).trim()
          if (t.status) {
            const s = String(t.status).trim().toLowerCase()
            if (VALID_STATUSES.includes(s as TodoStatus)) item.status = s as TodoStatus
          }
        } else {
          const validated = this._validate(t)
          existing.set(validated.id, validated)
          this._items.push(validated)
        }
      }
      // Rebuild preserving order
      const seen = new Set<string>()
      this._items = this._items.map(i => existing.get(i.id) ?? i).filter(i => {
        if (seen.has(i.id)) return false
        seen.add(i.id)
        return true
      })
    }
    return this.read()
  }

  read(): TodoItem[] {
    return this._items.map(i => ({ ...i }))
  }

  hasItems(): boolean { return this._items.length > 0 }

  formatForInjection(): string | null {
    const active = this._items.filter(i => i.status === 'pending' || i.status === 'in_progress')
    if (!active.length) return null
    const markers: Record<string, string> = {
      pending: '[ ]', in_progress: '[>]', completed: '[x]', cancelled: '[~]',
    }
    const lines = ['[Your active task list was preserved across context compression]']
    for (const item of active) {
      lines.push(`- ${markers[item.status]} ${item.id}. ${item.content} (${item.status})`)
    }
    return lines.join('\n')
  }

  private _validate(t: Record<string, unknown>): TodoItem {
    const id = String(t.id ?? '').trim() || '?'
    const content = String(t.content ?? '').trim() || '(no description)'
    let status = String(t.status ?? 'pending').trim().toLowerCase()
    if (!VALID_STATUSES.includes(status as TodoStatus)) status = 'pending'
    return { id, content, status: status as TodoStatus }
  }
}

// ── Tool ────────────────────────────────────────────────────────────────

const todoSchema = z.object({
  todos: z.array(z.object({
    id: z.string().describe('Unique identifier'),
    content: z.string().describe('Task description'),
    status: z.enum(VALID_STATUSES).default('pending'),
  })).optional().describe('Provide to write/update todos; omit to read'),
  merge: z.boolean().default(false).describe('If true, update by id and append new; if false, replace entire list'),
})

export class TodoTool extends BaseTool<typeof todoSchema> {
  readonly name = 'todo'
  readonly description = `In-memory task list for decomposing complex work.
Provide 'todos' to write; omit to read. Statuses: pending, in_progress, completed, cancelled.
Use merge=true to update by id (preserving existing items).`
  readonly inputSchema = todoSchema
  readonly permission = 'default' as const

  store = new TodoStore()

  async execute(input: z.infer<typeof todoSchema>, _ctx: ToolExecutionContext): Promise<ToolResult> {
    const items = input.todos
      ? this.store.write(input.todos as Array<Record<string, unknown>>, input.merge)
      : this.store.read()

    const summary = {
      total: items.length,
      pending: items.filter(i => i.status === 'pending').length,
      in_progress: items.filter(i => i.status === 'in_progress').length,
      completed: items.filter(i => i.status === 'completed').length,
      cancelled: items.filter(i => i.status === 'cancelled').length,
    }

    return this.ok(JSON.stringify({ todos: items, summary }, null, 2))
  }
}
