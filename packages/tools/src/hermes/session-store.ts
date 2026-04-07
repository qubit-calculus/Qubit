/**
 * SQLite session store for Qubit — TypeScript port of
 * srcodes/hermes-agent/hermes_state.py
 *
 * Provides persistent session storage with FTS5 full-text search.
 * Uses Bun's built-in SQLite (bun:sqlite) for zero-dependency access.
 *
 * Key design:
 * - WAL mode for concurrent readers + one writer
 * - FTS5 virtual table for fast text search across session messages
 * - Session chaining via parentSessionId for compression splits
 * - Cost tracking (estimated + actual) per session
 */

import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { getQubitHome } from './hermes-paths'

// ── Schema ───────────────────────────────────────────────────────────────────

const SCHEMA_VERSION = 1

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS schema_version (
  version INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  user_id TEXT,
  model TEXT,
  model_config TEXT,
  system_prompt TEXT,
  parent_session_id TEXT,
  started_at REAL NOT NULL,
  ended_at REAL,
  end_reason TEXT,
  message_count INTEGER DEFAULT 0,
  tool_call_count INTEGER DEFAULT 0,
  input_tokens INTEGER DEFAULT 0,
  output_tokens INTEGER DEFAULT 0,
  cache_read_tokens INTEGER DEFAULT 0,
  cache_write_tokens INTEGER DEFAULT 0,
  reasoning_tokens INTEGER DEFAULT 0,
  estimated_cost_usd REAL,
  actual_cost_usd REAL,
  title TEXT,
  FOREIGN KEY (parent_session_id) REFERENCES sessions(id)
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  role TEXT NOT NULL,
  content TEXT,
  tool_call_id TEXT,
  tool_calls TEXT,
  tool_name TEXT,
  timestamp REAL NOT NULL,
  token_count INTEGER,
  finish_reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessions_source ON sessions(source);
CREATE INDEX IF NOT EXISTS idx_sessions_parent ON sessions(parent_session_id);
CREATE INDEX IF NOT EXISTS idx_sessions_started ON sessions(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id, timestamp);
`

const FTS_SQL = `
CREATE VIRTUAL TABLE IF NOT EXISTS messages_fts USING fts5(
  content,
  content=messages,
  content_rowid=id
);

CREATE TRIGGER IF NOT EXISTS messages_fts_insert AFTER INSERT ON messages BEGIN
  INSERT INTO messages_fts(rowid, content) VALUES (new.id, new.content);
END;

CREATE TRIGGER IF NOT EXISTS messages_fts_delete AFTER DELETE ON messages BEGIN
  INSERT INTO messages_fts(messages_fts, rowid, content) VALUES('delete', old.id, old.content);
END;
`

// ── Types ────────────────────────────────────────────────────────────────────

export interface SessionRecord {
  id: string
  source: string
  userId?: string
  model?: string
  modelConfig?: Record<string, unknown>
  systemPrompt?: string
  parentSessionId?: string
  startedAt: number
  endedAt?: number
  endReason?: string
  messageCount: number
  toolCallCount: number
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  reasoningTokens: number
  estimatedCostUsd?: number
  actualCostUsd?: number
  title?: string
}

export interface MessageRecord {
  id: number
  sessionId: string
  role: string
  content?: string
  toolCallId?: string
  toolCalls?: string
  toolName?: string
  timestamp: number
  tokenCount?: number
  finishReason?: string
}

export interface SearchResult {
  messageId: number
  sessionId: string
  content: string
  role: string
  rank: number
}

// ── SessionDB ────────────────────────────────────────────────────────────────

export class SessionDB {
  private db: Database

  constructor(dbPath?: string) {
    const path = dbPath ?? join(getQubitHome(), 'state.db')
    mkdirSync(dirname(path), { recursive: true })

    this.db = new Database(path)
    this.db.exec('PRAGMA journal_mode=WAL')
    this.db.exec('PRAGMA foreign_keys=ON')
    this._initSchema()
  }

  private _initSchema(): void {
    this.db.exec(SCHEMA_SQL)

    const row = this.db.query('SELECT version FROM schema_version LIMIT 1').get() as { version: number } | null
    if (!row) {
      this.db.exec(`INSERT INTO schema_version (version) VALUES (${SCHEMA_VERSION})`)
    }

    // FTS5 setup
    try {
      this.db.exec('SELECT * FROM messages_fts LIMIT 0')
    } catch {
      this.db.exec(FTS_SQL)
    }
  }

  // ── Session lifecycle ──────────────────────────────────────────────────

  createSession(opts: {
    id: string
    source: string
    model?: string
    modelConfig?: Record<string, unknown>
    systemPrompt?: string
    userId?: string
    parentSessionId?: string
  }): string {
    this.db.query(`
      INSERT OR IGNORE INTO sessions (id, source, user_id, model, model_config,
        system_prompt, parent_session_id, started_at)
      VALUES ($id, $source, $userId, $model, $modelConfig, $systemPrompt, $parentSessionId, $startedAt)
    `).run({
      $id: opts.id,
      $source: opts.source,
      $userId: opts.userId ?? null,
      $model: opts.model ?? null,
      $modelConfig: opts.modelConfig ? JSON.stringify(opts.modelConfig) : null,
      $systemPrompt: opts.systemPrompt ?? null,
      $parentSessionId: opts.parentSessionId ?? null,
      $startedAt: Date.now() / 1000,
    })
    return opts.id
  }

  endSession(sessionId: string, endReason: string): void {
    this.db.query('UPDATE sessions SET ended_at = $t, end_reason = $r WHERE id = $id')
      .run({ $t: Date.now() / 1000, $r: endReason, $id: sessionId })
  }

  getSession(sessionId: string): SessionRecord | null {
    const row = this.db.query('SELECT * FROM sessions WHERE id = $id').get({ $id: sessionId }) as Record<string, unknown> | null
    if (!row) return null
    return this._mapSession(row)
  }

  listSessions(opts?: { source?: string; limit?: number; offset?: number }): SessionRecord[] {
    let sql = 'SELECT * FROM sessions'
    const params: Record<string, unknown> = {}

    if (opts?.source) {
      sql += ' WHERE source = $source'
      params.$source = opts.source
    }

    sql += ' ORDER BY started_at DESC'

    if (opts?.limit) {
      sql += ' LIMIT $limit'
      params.$limit = opts.limit
    }
    if (opts?.offset) {
      sql += ' OFFSET $offset'
      params.$offset = opts.offset
    }

    const rows = this.db.query(sql).all(params) as Record<string, unknown>[]
    return rows.map((r) => this._mapSession(r))
  }

  updateTitle(sessionId: string, title: string): void {
    this.db.query('UPDATE sessions SET title = $t WHERE id = $id')
      .run({ $t: title, $id: sessionId })
  }

  // ── Token counting ────────────────────────────────────────────────────

  updateTokenCounts(sessionId: string, delta: {
    inputTokens?: number
    outputTokens?: number
    cacheReadTokens?: number
    cacheWriteTokens?: number
    reasoningTokens?: number
    estimatedCostUsd?: number
    model?: string
  }): void {
    this.db.query(`
      UPDATE sessions SET
        input_tokens = input_tokens + $input,
        output_tokens = output_tokens + $output,
        cache_read_tokens = cache_read_tokens + $cacheRead,
        cache_write_tokens = cache_write_tokens + $cacheWrite,
        reasoning_tokens = reasoning_tokens + $reasoning,
        estimated_cost_usd = COALESCE(estimated_cost_usd, 0) + COALESCE($cost, 0),
        model = COALESCE(model, $model)
      WHERE id = $id
    `).run({
      $input: delta.inputTokens ?? 0,
      $output: delta.outputTokens ?? 0,
      $cacheRead: delta.cacheReadTokens ?? 0,
      $cacheWrite: delta.cacheWriteTokens ?? 0,
      $reasoning: delta.reasoningTokens ?? 0,
      $cost: delta.estimatedCostUsd ?? null,
      $model: delta.model ?? null,
      $id: sessionId,
    })
  }

  // ── Messages ──────────────────────────────────────────────────────────

  addMessage(opts: {
    sessionId: string
    role: string
    content?: string
    toolCallId?: string
    toolCalls?: unknown[]
    toolName?: string
    tokenCount?: number
    finishReason?: string
  }): number {
    const result = this.db.query(`
      INSERT INTO messages (session_id, role, content, tool_call_id, tool_calls,
        tool_name, timestamp, token_count, finish_reason)
      VALUES ($sessionId, $role, $content, $toolCallId, $toolCalls,
        $toolName, $timestamp, $tokenCount, $finishReason)
    `).run({
      $sessionId: opts.sessionId,
      $role: opts.role,
      $content: opts.content ?? null,
      $toolCallId: opts.toolCallId ?? null,
      $toolCalls: opts.toolCalls ? JSON.stringify(opts.toolCalls) : null,
      $toolName: opts.toolName ?? null,
      $timestamp: Date.now() / 1000,
      $tokenCount: opts.tokenCount ?? null,
      $finishReason: opts.finishReason ?? null,
    })

    // Update counters
    const countUpdate = opts.role === 'tool'
      ? 'message_count = message_count + 1, tool_call_count = tool_call_count + 1'
      : 'message_count = message_count + 1'
    this.db.exec(`UPDATE sessions SET ${countUpdate} WHERE id = '${opts.sessionId.replace(/'/g, "''")}'`)

    return Number(result.lastInsertRowid)
  }

  getMessages(sessionId: string, limit?: number): MessageRecord[] {
    let sql = 'SELECT * FROM messages WHERE session_id = $id ORDER BY timestamp ASC'
    const params: Record<string, unknown> = { $id: sessionId }

    if (limit) {
      sql += ' LIMIT $limit'
      params.$limit = limit
    }

    const rows = this.db.query(sql).all(params) as Record<string, unknown>[]
    return rows.map((r) => this._mapMessage(r))
  }

  // ── FTS5 Search ───────────────────────────────────────────────────────

  searchMessages(query: string, limit = 20): SearchResult[] {
    const rows = this.db.query(`
      SELECT m.id, m.session_id, m.content, m.role, rank
      FROM messages_fts f
      JOIN messages m ON m.id = f.rowid
      WHERE messages_fts MATCH $query
      ORDER BY rank
      LIMIT $limit
    `).all({ $query: query, $limit: limit }) as Record<string, unknown>[]

    return rows.map((r) => ({
      messageId: Number(r.id),
      sessionId: r.session_id as string,
      content: r.content as string,
      role: r.role as string,
      rank: Number(r.rank),
    }))
  }

  // ── Statistics ────────────────────────────────────────────────────────

  getStats(): { sessions: number; messages: number; totalInputTokens: number; totalOutputTokens: number; totalCostUsd: number } {
    const row = this.db.query(`
      SELECT
        COUNT(*) as sessions,
        COALESCE(SUM(message_count), 0) as messages,
        COALESCE(SUM(input_tokens), 0) as total_input,
        COALESCE(SUM(output_tokens), 0) as total_output,
        COALESCE(SUM(estimated_cost_usd), 0) as total_cost
      FROM sessions
    `).get() as Record<string, number>

    return {
      sessions: row.sessions,
      messages: row.messages,
      totalInputTokens: row.total_input,
      totalOutputTokens: row.total_output,
      totalCostUsd: row.total_cost,
    }
  }

  // ── Cleanup ───────────────────────────────────────────────────────────

  close(): void {
    try {
      this.db.exec('PRAGMA wal_checkpoint(PASSIVE)')
    } catch { /* best effort */ }
    this.db.close()
  }

  // ── Private helpers ───────────────────────────────────────────────────

  private _mapSession(row: Record<string, unknown>): SessionRecord {
    return {
      id: row.id as string,
      source: row.source as string,
      userId: row.user_id as string | undefined,
      model: row.model as string | undefined,
      modelConfig: row.model_config ? JSON.parse(row.model_config as string) : undefined,
      systemPrompt: row.system_prompt as string | undefined,
      parentSessionId: row.parent_session_id as string | undefined,
      startedAt: row.started_at as number,
      endedAt: row.ended_at as number | undefined,
      endReason: row.end_reason as string | undefined,
      messageCount: (row.message_count as number) ?? 0,
      toolCallCount: (row.tool_call_count as number) ?? 0,
      inputTokens: (row.input_tokens as number) ?? 0,
      outputTokens: (row.output_tokens as number) ?? 0,
      cacheReadTokens: (row.cache_read_tokens as number) ?? 0,
      cacheWriteTokens: (row.cache_write_tokens as number) ?? 0,
      reasoningTokens: (row.reasoning_tokens as number) ?? 0,
      estimatedCostUsd: row.estimated_cost_usd as number | undefined,
      actualCostUsd: row.actual_cost_usd as number | undefined,
      title: row.title as string | undefined,
    }
  }

  private _mapMessage(row: Record<string, unknown>): MessageRecord {
    return {
      id: Number(row.id),
      sessionId: row.session_id as string,
      role: row.role as string,
      content: row.content as string | undefined,
      toolCallId: row.tool_call_id as string | undefined,
      toolCalls: row.tool_calls as string | undefined,
      toolName: row.tool_name as string | undefined,
      timestamp: row.timestamp as number,
      tokenCount: row.token_count as number | undefined,
      finishReason: row.finish_reason as string | undefined,
    }
  }
}
