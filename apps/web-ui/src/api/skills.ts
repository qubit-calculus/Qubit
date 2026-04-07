/**
 * Skills API client
 * Ported from srcodes/picoclaw/web/frontend/src/api/skills.ts
 */

import { apiRequest } from './http'

export interface SkillItem {
  name: string
  path: string
  source: string
  description: string
  origin_kind: string
  registry_name?: string
}

export interface SkillDetailResponse extends SkillItem { content: string }

export interface SkillSearchResult {
  slug: string
  display_name: string
  summary: string
  installed: boolean
}

export const getSkills = () => apiRequest<{ skills: SkillItem[] }>('/api/skills')

export const getSkill = (name: string) =>
  apiRequest<SkillDetailResponse>(`/api/skills/${encodeURIComponent(name)}`)

export const searchSkills = (query: string, limit = 20, offset = 0) => {
  const p = new URLSearchParams({ q: query, limit: String(limit), offset: String(offset) })
  return apiRequest<{ results: SkillSearchResult[]; has_more: boolean }>(`/api/skills/search?${p.toString()}`)
}

export const installSkill = (slug: string, content?: string) =>
  apiRequest<{ status: string }>('/api/skills/install', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug, content }),
  })

export const uninstallSkill = (name: string) =>
  apiRequest<{ status: string }>(`/api/skills/${encodeURIComponent(name)}/uninstall`, { method: 'POST' })
