/**
 * Dashboard models API handler
 * Ported from srcodes/picoclaw/web/backend/api/models.go
 *
 * GET    /api/models           — List all models
 * POST   /api/models           — Add model
 * POST   /api/models/default   — Set default model
 * PUT    /api/models/:index    — Update model
 * DELETE /api/models/:index    — Delete model
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { ModelConfig, ModelResponse, QubitConfig } from './types.js'

export class ModelsHandler {
  constructor(private readonly configPath: string) {}

  async handleList(): Promise<Response> {
    const cfg = await this.loadConfig()
    const defaultModel = cfg.agents?.defaults?.model ?? ''
    const models: ModelResponse[] = (cfg.model_list ?? []).map((m, i) => ({
      index: i,
      model_name: m.model_name,
      model: m.model,
      api_base: m.api_base,
      api_key: maskAPIKey(m.api_key),
      proxy: m.proxy,
      auth_method: m.auth_method,
      connect_mode: m.connect_mode,
      workspace: m.workspace,
      rpm: m.rpm,
      max_tokens_field: m.max_tokens_field,
      request_timeout: m.request_timeout,
      thinking_level: m.thinking_level,
      extra_body: m.extra_body,
      enabled: m.enabled ?? true,
      available: !!m.api_key || !!m.auth_method,
      status: m.api_key || m.auth_method ? 'available' : 'unconfigured',
      is_default: m.model_name === defaultModel,
      is_virtual: m.connect_mode === 'virtual',
    }))
    return Response.json({ models, total: models.length, default_model: defaultModel })
  }

  async handleAdd(request: Request): Promise<Response> {
    const body = await request.json() as Partial<ModelConfig> & { api_key?: string }
    const cfg = await this.loadConfig()
    const model: ModelConfig = {
      model_name: body.model_name ?? body.model ?? 'unnamed',
      model: body.model ?? '',
      api_key: body.api_key,
      api_base: body.api_base,
      proxy: body.proxy,
      auth_method: body.auth_method,
      enabled: body.enabled ?? true,
    }
    cfg.model_list = cfg.model_list ?? []
    cfg.model_list.push(model)
    await this.saveConfig(cfg)
    return Response.json({ status: 'ok', index: cfg.model_list.length - 1 })
  }

  async handleSetDefault(request: Request): Promise<Response> {
    const { model_name } = await request.json() as { model_name: string }
    const cfg = await this.loadConfig()
    cfg.agents = cfg.agents ?? { defaults: {} }
    cfg.agents.defaults = cfg.agents.defaults ?? {}
    cfg.agents.defaults.model = model_name
    await this.saveConfig(cfg)
    return Response.json({ status: 'ok', default_model: model_name })
  }

  async handleUpdate(request: Request, index: number): Promise<Response> {
    const cfg = await this.loadConfig()
    if (index < 0 || index >= (cfg.model_list?.length ?? 0)) {
      return Response.json({ status: 'error', error: 'Invalid index' }, { status: 404 })
    }
    const body = await request.json() as Partial<ModelConfig> & { api_key?: string }
    const existing = cfg.model_list[index]
    cfg.model_list[index] = {
      ...existing,
      ...body,
      api_key: body.api_key !== undefined ? body.api_key : existing.api_key,
    }
    await this.saveConfig(cfg)
    return Response.json({ status: 'ok', index })
  }

  async handleDelete(index: number): Promise<Response> {
    const cfg = await this.loadConfig()
    if (index < 0 || index >= (cfg.model_list?.length ?? 0)) {
      return Response.json({ status: 'error', error: 'Invalid index' }, { status: 404 })
    }
    cfg.model_list.splice(index, 1)
    await this.saveConfig(cfg)
    return Response.json({ status: 'ok' })
  }

  private async loadConfig(): Promise<QubitConfig> {
    try {
      return JSON.parse(await readFile(this.configPath, 'utf-8'))
    } catch {
      return { agents: { defaults: {} }, model_list: [], channels: {}, tools: { exec: {} } }
    }
  }

  private async saveConfig(cfg: QubitConfig): Promise<void> {
    await mkdir(dirname(this.configPath), { recursive: true })
    await writeFile(this.configPath, JSON.stringify(cfg, null, 2), 'utf-8')
  }
}

function maskAPIKey(key: string | undefined): string {
  if (!key) return ''
  if (key.length <= 8) return '****'
  return key.slice(0, 4) + '****' + key.slice(-4)
}
