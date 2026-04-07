/**
 * OAuth API client
 * Ported from srcodes/picoclaw/web/frontend/src/api/oauth.ts
 */

import { apiRequest } from './http'

export type OAuthProvider = 'openai' | 'anthropic' | 'google'
export type OAuthMethod = 'browser' | 'device_code' | 'token'

export interface OAuthProviderStatus {
  provider: OAuthProvider
  display_name: string
  methods: OAuthMethod[]
  logged_in: boolean
  status: 'connected' | 'expired' | 'needs_refresh' | 'not_logged_in'
  auth_method?: string
  email?: string
}

export interface OAuthFlowState {
  flow_id: string
  provider: OAuthProvider
  method: OAuthMethod
  status: 'pending' | 'success' | 'error' | 'expired'
  error?: string
  user_code?: string
  verify_url?: string
}

export const getOAuthProviders = () =>
  apiRequest<{ providers: OAuthProviderStatus[] }>('/api/oauth/providers')

export const loginOAuth = (payload: { provider: OAuthProvider; method: OAuthMethod; token?: string }) =>
  apiRequest<{ status: string; flow_id?: string }>('/api/oauth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

export const getOAuthFlow = (flowId: string) =>
  apiRequest<OAuthFlowState>(`/api/oauth/flows/${encodeURIComponent(flowId)}`)

export const pollOAuthFlow = (flowId: string) =>
  apiRequest<OAuthFlowState>(`/api/oauth/flows/${encodeURIComponent(flowId)}/poll`, { method: 'POST' })

export const logoutOAuth = (provider: OAuthProvider) =>
  apiRequest<{ status: string }>('/api/oauth/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider }),
  })
