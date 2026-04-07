/**
 * Models API client
 * Ported from srcodes/picoclaw/web/frontend/src/api/models.ts
 */

import { apiRequest } from './http'

export interface ModelInfo {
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

interface ModelsListResponse {
  models: ModelInfo[]
  total: number
  default_model: string
}

interface ModelActionResponse { status: string; index?: number; default_model?: string }

export const getModels = () => apiRequest<ModelsListResponse>('/api/models')

export const addModel = (model: Partial<ModelInfo>) =>
  apiRequest<ModelActionResponse>('/api/models', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(model),
  })

export const updateModel = (index: number, model: Partial<ModelInfo>) =>
  apiRequest<ModelActionResponse>(`/api/models/${index}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(model),
  })

export const deleteModel = (index: number) =>
  apiRequest<ModelActionResponse>(`/api/models/${index}`, { method: 'DELETE' })

export const setDefaultModel = (model_name: string) =>
  apiRequest<ModelActionResponse>('/api/models/default', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model_name }),
  })
