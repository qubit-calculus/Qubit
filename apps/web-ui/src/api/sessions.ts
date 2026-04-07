/**
 * Sessions API client
 * Ported from srcodes/picoclaw/web/frontend/src/api/sessions.ts
 */

import { dashboardFetch } from './http'

export interface SessionSummary {
  id: string
  title: string
  preview: string
  message_count: number
  created: string
  updated: string
}

export interface SessionDetail {
  id: string
  messages: { role: 'user' | 'assistant'; content: string; media?: string[] }[]
  summary: string
  created: string
  updated: string
}

export const getSessions = async (offset = 0, limit = 20): Promise<SessionSummary[]> => {
  const p = new URLSearchParams({ offset: String(offset), limit: String(limit) })
  const res = await dashboardFetch(`/api/sessions?${p.toString()}`)
  if (!res.ok) throw new Error(`Failed to fetch sessions: ${res.status}`)
  return res.json()
}

export const getSessionHistory = async (id: string): Promise<SessionDetail> => {
  const res = await dashboardFetch(`/api/sessions/${encodeURIComponent(id)}`)
  if (!res.ok) throw new Error(`Failed to fetch session: ${res.status}`)
  return res.json()
}

export const deleteSession = async (id: string): Promise<void> => {
  const res = await dashboardFetch(`/api/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!res.ok) throw new Error(`Failed to delete session: ${res.status}`)
}
