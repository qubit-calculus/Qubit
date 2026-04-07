/**
 * Channels API client
 * Ported from srcodes/picoclaw/web/frontend/src/api/channels.ts
 */

import { apiRequest } from './http'

export interface SupportedChannel {
  name: string
  display_name?: string
  config_key: string
  variant?: string
}

export type ChannelConfig = Record<string, unknown>

interface ChannelConfigResponse {
  config: ChannelConfig
  configured_secrets: string[]
  config_key: string
  variant?: string
}

export const getChannelsCatalog = () =>
  apiRequest<{ channels: SupportedChannel[] }>('/api/channels/catalog')

export const getChannelConfig = (name: string) =>
  apiRequest<ChannelConfigResponse>(`/api/channels/${encodeURIComponent(name)}/config`)

export const updateChannelConfig = (name: string, config: ChannelConfig) =>
  apiRequest<{ status: string }>(`/api/channels/${encodeURIComponent(name)}/config`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  })

export const getAppConfig = () => apiRequest<Record<string, unknown>>('/api/config')
