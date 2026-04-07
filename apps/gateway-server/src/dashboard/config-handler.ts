/**
 * Dashboard config API handler
 * Ported from srcodes/picoclaw/web/backend/api/config.go
 *
 * GET  /api/config  — Return full config
 * PUT  /api/config  — Replace config
 * PATCH /api/config — Merge-patch config
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { QubitConfig } from './types.js'

const MAX_BODY = 1 << 20 // 1 MB

export class ConfigHandler {
  constructor(private readonly configPath: string) {}

  async handleGet(): Promise<Response> {
    const cfg = await this.loadConfig()
    return Response.json(cfg)
  }

  async handlePut(request: Request): Promise<Response> {
    const body = await this.readBody(request)
    if (!body) return new Response('Failed to read body', { status: 400 })

    let cfg: QubitConfig
    try {
      cfg = JSON.parse(body)
    } catch {
      return Response.json({ status: 'error', errors: ['Invalid JSON'] }, { status: 400 })
    }

    const errors = this.validateConfig(cfg)
    if (errors.length > 0) {
      return Response.json({ status: 'validation_error', errors }, { status: 400 })
    }

    await this.saveConfig(cfg)
    return Response.json({ status: 'ok' })
  }

  async handlePatch(request: Request): Promise<Response> {
    const body = await this.readBody(request)
    if (!body) return new Response('Failed to read body', { status: 400 })

    let patch: Record<string, unknown>
    try {
      patch = JSON.parse(body)
    } catch {
      return Response.json({ status: 'error', errors: ['Invalid JSON'] }, { status: 400 })
    }

    const existing = await this.loadConfig()
    const merged = { ...existing, ...patch } as QubitConfig
    await this.saveConfig(merged)
    return Response.json({ status: 'ok' })
  }

  private async loadConfig(): Promise<QubitConfig> {
    try {
      const raw = await readFile(this.configPath, 'utf-8')
      return JSON.parse(raw)
    } catch {
      return this.defaultConfig()
    }
  }

  private async saveConfig(cfg: QubitConfig): Promise<void> {
    await mkdir(dirname(this.configPath), { recursive: true })
    await writeFile(this.configPath, JSON.stringify(cfg, null, 2), 'utf-8')
  }

  private validateConfig(cfg: QubitConfig): string[] {
    const errors: string[] = []
    if (!cfg.agents) errors.push('Missing agents section')
    if (!cfg.model_list || !Array.isArray(cfg.model_list)) {
      errors.push('model_list must be an array')
    }
    return errors
  }

  private defaultConfig(): QubitConfig {
    return {
      agents: { defaults: {} },
      model_list: [],
      channels: {},
      tools: { exec: { allow_remote: false } },
    }
  }

  private async readBody(request: Request): Promise<string | null> {
    try {
      const text = await request.text()
      if (text.length > MAX_BODY) return null
      return text
    } catch {
      return null
    }
  }
}
