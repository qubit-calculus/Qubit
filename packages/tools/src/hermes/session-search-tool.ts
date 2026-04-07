/**
 * Session Search Tool — Long-term conversation recall via FTS.
 *
 * Ported from srcodes/hermes-agent/tools/session_search_tool.py.
 * Searches past session transcripts, groups by session, and optionally
 * summarizes matches via an auxiliary LLM.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

const MAX_SESSION_CHARS = 100_000

export interface SessionMessage {
  role: string
  content: string
  toolName?: string
  toolCalls?: Array<{ name: string }>
}

export interface SessionMeta {
  sessionId: string
  source: string
  startedAt: number
  messageCount: number
}

export interface SearchMatch {
  sessionId: string
  score: number
  message: string
}

// Injected search backend (SQLite FTS5 or LanceDB)
export type SessionSearchFn = (query: string, opts?: {
  limit?: number
  excludeSessionId?: string
}) => Promise<{
  matches: SearchMatch[]
  sessions: Map<string, SessionMeta>
}>

export type SessionMessagesFn = (sessionId: string) => Promise<SessionMessage[]>

export type SummarizeFn = (transcript: string, query: string, meta: SessionMeta) => Promise<string | null>

function formatConversation(messages: SessionMessage[]): string {
  const parts: string[] = []
  for (const msg of messages) {
    const role = msg.role.toUpperCase()
    const content = msg.content || ''
    if (role === 'TOOL' && msg.toolName) {
      const truncated = content.length > 500
        ? content.slice(0, 250) + '\n...[truncated]...\n' + content.slice(-250)
        : content
      parts.push(`[TOOL:${msg.toolName}]: ${truncated}`)
    } else if (role === 'ASSISTANT' && msg.toolCalls?.length) {
      const names = msg.toolCalls.map(tc => tc.name).join(', ')
      parts.push(`[ASSISTANT]: [Called: ${names}]`)
      if (content) parts.push(`[ASSISTANT]: ${content}`)
    } else {
      parts.push(`[${role}]: ${content}`)
    }
  }
  return parts.join('\n\n')
}

function truncateAroundMatches(text: string, query: string, maxChars = MAX_SESSION_CHARS): string {
  if (text.length <= maxChars) return text

  const terms = query.toLowerCase().split(/\s+/)
  const lower = text.toLowerCase()
  let firstMatch = text.length
  for (const term of terms) {
    const pos = lower.indexOf(term)
    if (pos !== -1 && pos < firstMatch) firstMatch = pos
  }
  if (firstMatch === text.length) firstMatch = 0

  const half = Math.floor(maxChars / 2)
  let start = Math.max(0, firstMatch - half)
  let end = Math.min(text.length, start + maxChars)
  if (end - start < maxChars) start = Math.max(0, end - maxChars)

  const prefix = start > 0 ? '...[earlier truncated]...\n\n' : ''
  const suffix = end < text.length ? '\n\n...[later truncated]...' : ''
  return prefix + text.slice(start, end) + suffix
}

function formatTimestamp(ts: number | string | null): string {
  if (ts == null) return 'unknown'
  try {
    const d = typeof ts === 'number' ? new Date(ts * 1000) : new Date(ts)
    return d.toLocaleString()
  } catch { return String(ts) }
}

// ── Tool ────────────────────────────────────────────────────────────────

const sessionSearchSchema = z.object({
  query: z.string().describe('Search query for past conversations'),
  limit: z.number().default(3).describe('Max sessions to return (default 3)'),
  summarize: z.boolean().default(true).describe('Summarize matches with auxiliary LLM'),
})

export class SessionSearchTool extends BaseTool<typeof sessionSearchSchema> {
  readonly name = 'session_search'
  readonly description = `Search past conversation sessions by keyword.
Returns focused summaries of matching sessions. Use to recall previous work, decisions, commands, or outcomes.`
  readonly inputSchema = sessionSearchSchema
  readonly permission = 'default' as const

  /** Injected at startup */
  onSearch?: SessionSearchFn
  onGetMessages?: SessionMessagesFn
  onSummarize?: SummarizeFn

  async execute(input: z.infer<typeof sessionSearchSchema>, _ctx: ToolExecutionContext): Promise<ToolResult> {
    if (!this.onSearch) return this.err('Session search backend not connected')
    if (!input.query.trim()) return this.err('Query is required')

    const { matches, sessions } = await this.onSearch(input.query, { limit: input.limit * 2 })
    if (!matches.length) return this.ok(`No sessions found matching "${input.query}"`)

    // Group by session, take top N unique
    const seen = new Set<string>()
    const topSessions: string[] = []
    for (const m of matches) {
      if (!seen.has(m.sessionId)) {
        seen.add(m.sessionId)
        topSessions.push(m.sessionId)
        if (topSessions.length >= input.limit) break
      }
    }

    const results: string[] = []
    for (const sessionId of topSessions) {
      const meta = sessions.get(sessionId)
      if (!meta) continue

      if (input.summarize && this.onSummarize && this.onGetMessages) {
        const messages = await this.onGetMessages(sessionId)
        const transcript = formatConversation(messages)
        const truncated = truncateAroundMatches(transcript, input.query)
        const summary = await this.onSummarize(truncated, input.query, meta)
        results.push(
          `--- Session: ${meta.source} (${formatTimestamp(meta.startedAt)}) ---\n${summary ?? '(summarization unavailable)'}`
        )
      } else {
        results.push(
          `--- Session: ${meta.source} (${formatTimestamp(meta.startedAt)}) ---\n${meta.messageCount} messages`
        )
      }
    }

    return this.ok(results.join('\n\n'))
  }
}
