/**
 * System API client
 * Ported from srcodes/picoclaw/web/frontend/src/api/system.ts
 */

import { apiRequest } from './http'

export interface SystemVersionInfo {
  version: string
  git_commit?: string
  build_time?: string
  runtime: string
}

export interface LauncherConfig {
  port: number
  public: boolean
  allowed_cidrs: string[]
  launcher_token: string
}

export interface AutoStartStatus {
  enabled: boolean
  supported: boolean
  platform: string
  message?: string
}

export const getSystemVersion = () => apiRequest<SystemVersionInfo>('/api/system/version')
export const getAutoStartStatus = () => apiRequest<AutoStartStatus>('/api/system/autostart')

export const setAutoStartEnabled = (enabled: boolean) =>
  apiRequest<AutoStartStatus>('/api/system/autostart', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  })

export const getLauncherConfig = () => apiRequest<LauncherConfig>('/api/system/launcher-config')

export const setLauncherConfig = (cfg: LauncherConfig) =>
  apiRequest<LauncherConfig>('/api/system/launcher-config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cfg),
  })
