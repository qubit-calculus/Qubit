/**
 * Sessions Tool — Search and list conversation sessions.
 *
 * Ported from hermes-agent/tools/session_search_tool.py.
 * Wraps the SessionDB from @qubit/memory for search/list operations.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import type { SessionDB } from '@qubit/memory'

// ── Types ──────────────────────────────────────────────────────────────────

export interface SessionToolOptions {
  /** Callback to get/create the SessionDB instance */
  getDb: () => SessionDB
}

// ── Sessions Tool ──────────────────────────────────────────────────────────

const sessionsSchema = z.object({
  action: z.enum(['list', 'search']).describe(
    '"list" shows recent sessions, "search" does FTS5 keyword search across messages'
  ),
  query: z.string().optional().describe(
    'Search query for FTS5 (for search action). Use simple keywords, not full sentences.'
  ),
  limit: z.number().optional().default(20).describe('Max results to return'),
  role_filter: z.enum(['user', 'assistant']).optional().describe(
    'Filter to only messages from this role'
  ),
})

export class SessionsTool extends BaseTool<typeof sessionsSchema> {
  readonly name = 'sessions'
  readonly description = `Search and list conversation sessions from history.

Actions:
- list: Show recent sessions with titles and dates
- search: Full-text search across all session messages using FTS5

Examples:
- { action: "list", limit: 10 }
- { action: "search", query: "kubernetes deployment", limit: 5 }
- { action: "search", query: "refactor", role_filter: "user" }`
  readonly inputSchema = sessionsSchema
  readonly permission = 'auto' as const
  readonly readonly = true

  private getDb: (() => SessionDB) | undefined

  configure(opts: SessionToolOptions): void {
    this.getDb = opts.getDb
  }

  async execute(
    input: z.infer<typeof sessionsSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    if (!this.getDb) {
      return this.err('SessionDB not configured. Call configure({ getDb: () => db }) first.')
    }

    const db = this.getDb()
    const limit = Math.min(input.limit ?? 20, 100)

    switch (input.action) {
      case 'list': {
        const sessions = db.listSessions({ limit })
        if (sessions.length === 0) {
          return this.ok('No sessions found.')
        }
        const lines = sessions.map((s: any) => {
          const date = new Date(s.started_at).toLocaleDateString()
          const title = s.title || '(untitled)'
          const preview = s.preview ? ` — ${s.preview.slice(0, 60)}` : ''
          return `[${s.session_id.slice(0, 8)}] ${date} ${title}${preview}`
        })
        return this.ok(`Recent sessions (${sessions.length}):\n${lines.join('\n')}`)
      }

      case 'search': {
        if (!input.query) {
          return this.err('search requires a query')
        }
        const results = db.searchMessages({
          query: input.query,
          limit,
          roleFilter: input.role_filter ? [input.role_filter] : undefined,
        })
        if (results.length === 0) {
          return this.ok(`No results for "${input.query}"`)
        }
        const lines = results.map((r: any) => {
          const sid = r.session_id?.slice(0, 8) ?? '?'
          const role = r.role ?? '?'
          const snippet = (r.snippet ?? '').replace(/>>>|<<</g, '').slice(0, 120)
          return `[${sid}] (${role}) ${snippet}`
        })
        return this.ok(
          `Found ${results.length} results for "${input.query}":\n${lines.join('\n')}`
        )
      }

      default:
        return this.err(`Unknown action: ${input.action}`)
    }
  }
}
