/**
 * Dashboard API shared types
 * Ported from srcodes/picoclaw/web/backend/api/*.go
 */

// ── Config ────────────────────────────────────────────────────────────────

export interface QubitConfig {
  agents: { defaults: { model?: string } }
  model_list: ModelConfig[]
  channels: Record<string, ChannelConfig>
  tools: { exec: { allow_remote?: boolean } }
  [key: string]: unknown
}

export interface ModelConfig {
  model_name: string
  model: string
  api_base?: string
  api_key?: string
  proxy?: string
  auth_method?: string
  connect_mode?: string
  workspace?: string
  rpm?: number
  max_tokens_field?: string
  request_timeout?: number
  thinking_level?: string
  extra_body?: Record<string, unknown>
  enabled: boolean
}

// ── Models ────────────────────────────────────────────────────────────────

export interface ModelResponse {
  index: number
  model_name: string
  model: string
  api_base?: string
  api_key: string
  proxy?: string
  auth_method?: string
  connect_mode?: string
  workspace?: string
  rpm?: number
  max_tokens_field?: string
  request_timeout?: number
  thinking_level?: string
  extra_body?: Record<string, unknown>
  enabled: boolean
  available: boolean
  status: 'available' | 'unconfigured' | 'unreachable'
  is_default: boolean
  is_virtual: boolean
}

// ── Channels ──────────────────────────────────────────────────────────────

export interface ChannelConfig {
  enabled?: boolean
  token?: string
  [key: string]: unknown
}

export interface SupportedChannel {
  name: string
  display_name?: string
  config_key: string
  variant?: string
}

// ── Gateway ───────────────────────────────────────────────────────────────

export type GatewayStatus =
  | 'running'
  | 'starting'
  | 'restarting'
  | 'stopped'
  | 'error'

export interface GatewayStatusResponse {
  gateway_status: GatewayStatus
  gateway_start_allowed?: boolean
  gateway_start_reason?: string
  gateway_restart_required?: boolean
  pid?: number
  boot_default_model?: string
  config_default_model?: string
}

// ── Sessions ──────────────────────────────────────────────────────────────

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

// ── OAuth ─────────────────────────────────────────────────────────────────

export type OAuthProvider = 'openai' | 'anthropic' | 'google'
export type OAuthMethod = 'browser' | 'device_code' | 'token'

export interface OAuthProviderStatus {
  provider: OAuthProvider
  display_name: string
  methods: OAuthMethod[]
  logged_in: boolean
  status: 'connected' | 'expired' | 'needs_refresh' | 'not_logged_in'
  auth_method?: string
  expires_at?: string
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
  interval?: number
}

// ── Skills ────────────────────────────────────────────────────────────────

export interface SkillItem {
  name: string
  path: string
  source: string
  description: string
  origin_kind: string
  registry_name?: string
  registry_url?: string
}

// ── Tools ─────────────────────────────────────────────────────────────────

export interface ToolItem {
  name: string
  description: string
  category: string
  config_key: string
  status: 'enabled' | 'disabled' | 'blocked'
  reason_code?: string
}

// ── System ────────────────────────────────────────────────────────────────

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
