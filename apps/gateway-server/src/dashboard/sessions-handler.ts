/**
 * Dashboard sessions API handler
 * Ported from srcodes/picoclaw/web/backend/api/session.go
 *
 * GET    /api/sessions        — List sessions
 * GET    /api/sessions/:id    — Get session detail
 * DELETE /api/sessions/:id    — Delete session
 */

import { readdir, readFile, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { SessionSummary, SessionDetail } from './types.js'

export class SessionsHandler {
  constructor(private readonly dataDir: string) {}

  private get sessionsDir(): string {
    return join(this.dataDir, 'sessions')
  }

  async handleList(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const offset = parseInt(url.searchParams.get('offset') ?? '0', 10)
    const limit = Math.min(
      parseInt(url.searchParams.get('limit') ?? '20', 10),
      100,
    )

    let files: string[]
    try {
      files = (await readdir(this.sessionsDir))
        .filter((f) => f.endsWith('.jsonl'))
        .sort()
        .reverse()
    } catch {
      return Response.json([])
    }

    const page = files.slice(offset, offset + limit)
    const summaries: SessionSummary[] = []
    for (const file of page) {
      const summary = await this.buildSummary(file)
      if (summary) summaries.push(summary)
    }
    return Response.json(summaries)
  }

  async handleGet(id: string): Promise<Response> {
    const sanitizedId = id.replace(/[^a-zA-Z0-9_-]/g, '')
    const filePath = join(this.sessionsDir, `${sanitizedId}.jsonl`)
    try {
      const raw = await readFile(filePath, 'utf-8')
      const lines = raw.trim().split('\n').filter(Boolean)
      const messages = lines
        .map((line) => {
          try {
            return JSON.parse(line)
          } catch {
            return null
          }
        })
        .filter(Boolean) as SessionDetail['messages']

      const fstat = await stat(filePath)
      const detail: SessionDetail = {
        id: sanitizedId,
        messages,
        summary: messages[0]?.content?.slice(0, 100) ?? '',
        created: fstat.birthtime.toISOString(),
        updated: fstat.mtime.toISOString(),
      }
      return Response.json(detail)
    } catch {
      return Response.json({ error: 'Session not found' }, { status: 404 })
    }
  }

  async handleDelete(id: string): Promise<Response> {
    const sanitizedId = id.replace(/[^a-zA-Z0-9_-]/g, '')
    const filePath = join(this.sessionsDir, `${sanitizedId}.jsonl`)
    try {
      await rm(filePath)
      return Response.json({ status: 'ok' })
    } catch {
      return Response.json({ error: 'Session not found' }, { status: 404 })
    }
  }

  private async buildSummary(
    filename: string,
  ): Promise<SessionSummary | null> {
    try {
      const filePath = join(this.sessionsDir, filename)
      const raw = await readFile(filePath, 'utf-8')
      const lines = raw.trim().split('\n').filter(Boolean)
      if (lines.length === 0) return null
      const first = JSON.parse(lines[0])
      const fstat = await stat(filePath)
      return {
        id: filename.replace('.jsonl', ''),
        title: first.content?.slice(0, 60) ?? 'Untitled',
        preview: first.content?.slice(0, 120) ?? '',
        message_count: lines.length,
        created: fstat.birthtime.toISOString(),
        updated: fstat.mtime.toISOString(),
      }
    } catch {
      return null
    }
  }
}
