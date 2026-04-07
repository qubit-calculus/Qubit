/**
 * Gateway API client
 * Ported from srcodes/picoclaw/web/frontend/src/api/gateway.ts
 */

import { apiRequest } from './http'

export interface GatewayStatusResponse {
  gateway_status: 'running' | 'starting' | 'restarting' | 'stopped' | 'error'
  gateway_start_allowed?: boolean
  gateway_restart_required?: boolean
  pid?: number
}

interface GatewayLogsResponse { logs?: string[]; log_total?: number; log_run_id?: number }
interface GatewayActionResponse { status: string; pid?: number; log_run_id?: number }

export const getGatewayStatus = () => apiRequest<GatewayStatusResponse>('/api/gateway/status')

export const getGatewayLogs = (opts?: { log_offset?: number; log_run_id?: number }) => {
  const p = new URLSearchParams()
  if (opts?.log_offset !== undefined) p.set('log_offset', String(opts.log_offset))
  if (opts?.log_run_id !== undefined) p.set('log_run_id', String(opts.log_run_id))
  const qs = p.toString() ? `?${p.toString()}` : ''
  return apiRequest<GatewayLogsResponse>(`/api/gateway/logs${qs}`)
}

export const startGateway = () => apiRequest<GatewayActionResponse>('/api/gateway/start', { method: 'POST' })
export const stopGateway = () => apiRequest<GatewayActionResponse>('/api/gateway/stop', { method: 'POST' })
export const restartGateway = () => apiRequest<GatewayActionResponse>('/api/gateway/restart', { method: 'POST' })
export const clearGatewayLogs = () => apiRequest<GatewayActionResponse>('/api/gateway/logs/clear', { method: 'POST' })

export type { GatewayLogsResponse, GatewayActionResponse }
