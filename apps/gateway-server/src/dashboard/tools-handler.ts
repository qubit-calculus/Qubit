/**
 * Dashboard tools API handler
 * Ported from srcodes/picoclaw/web/backend/api/tools.go
 *
 * GET /api/tools                   — List registered tools
 * PUT /api/tools/:name/state       — Enable/disable a tool
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { ToolItem, QubitConfig } from './types.js'

export class ToolsHandler {
  constructor(private readonly configPath: string) {}

  async handleList(): Promise<Response> {
    const cfg = await this.loadConfig()
    const tools = this.buildToolList(cfg)
    return Response.json({ tools })
  }

  async handleSetState(
    name: string,
    request: Request,
  ): Promise<Response> {
    const { enabled } = (await request.json()) as { enabled: boolean }
    const cfg = await this.loadConfig()
    cfg.tools = cfg.tools ?? { exec: {} }
    const key = `tool_${name}_enabled`
    ;(cfg.tools as Record<string, unknown>)[key] = enabled
    await this.saveConfig(cfg)
    return Response.json({ status: 'ok' })
  }

  private buildToolList(cfg: QubitConfig): ToolItem[] {
    const tools = cfg.tools ?? { exec: {} }
    const categories: Record<string, string[]> = {
      filesystem: ['file_read', 'file_write', 'file_edit', 'glob', 'grep'],
      execution: ['bash', 'exec'],
      agent: ['agent', 'task', 'delegation'],
      automation: ['cron', 'sleep'],
      information: ['web_search', 'skill'],
      session: ['sessions', 'registry'],
    }

    const result: ToolItem[] = []
    for (const [category, names] of Object.entries(categories)) {
      for (const toolName of names) {
        const configKey = `tool_${toolName}_enabled`
        const explicitDisabled =
          (tools as Record<string, unknown>)[configKey] === false
        result.push({
          name: toolName,
          description: `${toolName} tool`,
          category,
          config_key: configKey,
          status: explicitDisabled ? 'disabled' : 'enabled',
        })
      }
    }
    return result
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
