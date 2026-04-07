/**
 * Dashboard channels API handler
 * Ported from srcodes/picoclaw/web/backend/api/channels.go
 *
 * GET /api/channels/catalog        — List supported channels
 * GET /api/channels/:name/config   — Get channel config
 * PUT /api/channels/:name/config   — Update channel config
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { SupportedChannel, QubitConfig } from './types.js'

const CHANNEL_CATALOG: SupportedChannel[] = [
  { name: 'telegram', display_name: 'Telegram', config_key: 'telegram' },
  { name: 'discord', display_name: 'Discord', config_key: 'discord' },
  { name: 'slack', display_name: 'Slack', config_key: 'slack' },
  { name: 'whatsapp', display_name: 'WhatsApp', config_key: 'whatsapp' },
  { name: 'signal', display_name: 'Signal', config_key: 'signal' },
  { name: 'matrix', display_name: 'Matrix', config_key: 'matrix' },
  { name: 'mattermost', display_name: 'Mattermost', config_key: 'mattermost' },
  { name: 'dingtalk', display_name: 'DingTalk', config_key: 'dingtalk' },
  { name: 'feishu', display_name: 'Feishu/Lark', config_key: 'feishu' },
  { name: 'wecom', display_name: 'WeCom', config_key: 'wecom' },
  { name: 'weixin', display_name: 'WeChat', config_key: 'weixin', variant: 'weixin' },
  { name: 'email', display_name: 'Email', config_key: 'email' },
  { name: 'sms', display_name: 'SMS', config_key: 'sms' },
  { name: 'webhook', display_name: 'Webhook', config_key: 'webhook' },
  { name: 'pico', display_name: 'Pico (Direct Chat)', config_key: 'pico' },
]

export class ChannelsHandler {
  constructor(private readonly configPath: string) {}

  handleCatalog(): Response {
    return Response.json({ channels: CHANNEL_CATALOG })
  }

  async handleGetConfig(name: string): Promise<Response> {
    const entry = CHANNEL_CATALOG.find((c) => c.name === name)
    if (!entry) {
      return Response.json({ error: `Unknown channel: ${name}` }, { status: 404 })
    }
    const cfg = await this.loadConfig()
    const channelCfg = cfg.channels?.[entry.config_key] ?? {}
    const secretKeys = Object.keys(channelCfg).filter(
      (k) => k.includes('token') || k.includes('secret') || k.includes('key'),
    )
    return Response.json({
      config: channelCfg,
      configured_secrets: secretKeys.filter((k) => !!channelCfg[k]),
      config_key: entry.config_key,
      variant: entry.variant,
    })
  }

  async handleUpdateConfig(name: string, request: Request): Promise<Response> {
    const entry = CHANNEL_CATALOG.find((c) => c.name === name)
    if (!entry) {
      return Response.json({ error: `Unknown channel: ${name}` }, { status: 404 })
    }
    const body = (await request.json()) as Record<string, unknown>
    const cfg = await this.loadConfig()
    cfg.channels = cfg.channels ?? {}
    cfg.channels[entry.config_key] = { ...cfg.channels[entry.config_key], ...body }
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
