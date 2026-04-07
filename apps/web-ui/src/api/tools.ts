/**
 * Tools API client
 * Ported from srcodes/picoclaw/web/frontend/src/api/tools.ts
 */

import { apiRequest } from './http'

export interface ToolItem {
  name: string
  description: string
  category: string
  config_key: string
  status: 'enabled' | 'disabled' | 'blocked'
  reason_code?: string
}

export const getTools = () => apiRequest<{ tools: ToolItem[] }>('/api/tools')

export const setToolEnabled = (name: string, enabled: boolean) =>
  apiRequest<{ status: string }>(`/api/tools/${encodeURIComponent(name)}/state`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  })
