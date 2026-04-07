/**
 * Gateway runner — TypeScript port of
 * srcodes/hermes-agent/gateway/run.py
 *
 * Manages platform adapter lifecycle: startup, message routing,
 * shutdown, and health monitoring.
 */

import {
  Platform,
  BasePlatformAdapter,
  type PlatformConfig,
  type MessageHandler,
  type MessageEvent,
} from './platform-adapter'
import { DeliveryRouter } from './delivery'
import { DingTalkAdapter } from './dingtalk-adapter'
import { WeComAdapter } from './wecom-adapter'
import { EmailAdapter } from './email-adapter'
import { SmsAdapter } from './sms-adapter'
import { WebhookAdapter } from './webhook-adapter'
import { HomeAssistantAdapter } from './homeassistant-adapter'
import { FeishuAdapter } from './feishu-adapter'

// ── Types ────────────────────────────────────────────────────────────────────

export interface GatewayConfig {
  dataDir: string
  platforms: Map<Platform, PlatformConfig>
  messageHandler: MessageHandler
}

export interface PlatformStatus {
  platform: Platform
  connected: boolean
  error?: string
  errorCode?: string
  retryable?: boolean
}

// ── Adapter Factory ──────────────────────────────────────────────────────────

/**
 * Adapter constructors for Hermes-only platforms.
 * OpenClaw channel extensions are handled separately via ExtensionRegistry.
 */
const HERMES_ADAPTER_FACTORIES: Partial<Record<Platform, (config: PlatformConfig) => BasePlatformAdapter>> = {
  [Platform.DINGTALK]: (c) => new DingTalkAdapter(c),
  [Platform.WECOM]: (c) => new WeComAdapter(c),
  [Platform.EMAIL]: (c) => new EmailAdapter(c),
  [Platform.SMS]: (c) => new SmsAdapter(c),
  [Platform.WEBHOOK]: (c) => new WebhookAdapter(c),
  [Platform.HOMEASSISTANT]: (c) => new HomeAssistantAdapter(c),
  [Platform.FEISHU]: (c) => new FeishuAdapter(c),
}

// ── Gateway Runner ───────────────────────────────────────────────────────────

export class GatewayRunner {
  private adapters = new Map<Platform, BasePlatformAdapter>()
  private delivery: DeliveryRouter
  private messageHandler: MessageHandler
  private running = false

  constructor(config: GatewayConfig) {
    this.delivery = new DeliveryRouter({ dataDir: config.dataDir })
    this.messageHandler = config.messageHandler

    // Instantiate adapters for enabled platforms
    for (const [platform, pConfig] of config.platforms) {
      if (!pConfig.enabled) continue

      const factory = HERMES_ADAPTER_FACTORIES[platform]
      if (!factory) continue // Skip platforms handled by OpenClaw extensions

      const adapter = factory(pConfig)
      adapter.setMessageHandler(this.messageHandler)

      if (pConfig.homeChannel) {
        this.delivery.setHomeChannel(pConfig.homeChannel)
      }

      adapter.setFatalErrorHandler((a) => {
        console.error(`[Gateway] Fatal error on ${a.name}: ${a.fatalErrorMessage}`)
      })

      this.adapters.set(platform, adapter)
      this.delivery.registerAdapter(platform, adapter)
    }
  }

  /** Connect all enabled platform adapters. */
  async start(): Promise<PlatformStatus[]> {
    const results: PlatformStatus[] = []

    for (const [platform, adapter] of this.adapters) {
      try {
        const ok = await adapter.connect()
        results.push({
          platform,
          connected: ok,
          error: ok ? undefined : adapter.fatalErrorMessage ?? 'Connection failed',
          errorCode: adapter.fatalErrorCode ?? undefined,
          retryable: adapter.fatalErrorRetryable,
        })
      } catch (err) {
        results.push({
          platform,
          connected: false,
          error: String(err),
          retryable: true,
        })
      }
    }

    this.running = true
    return results
  }

  /** Gracefully disconnect all adapters. */
  async stop(): Promise<void> {
    this.running = false
    const disconnects = [...this.adapters.values()].map((a) => a.disconnect().catch(() => {}))
    await Promise.all(disconnects)
  }

  /** Get status of all platform adapters. */
  status(): PlatformStatus[] {
    return [...this.adapters.entries()].map(([platform, adapter]) => ({
      platform,
      connected: adapter.isConnected,
      error: adapter.fatalErrorMessage ?? undefined,
      errorCode: adapter.fatalErrorCode ?? undefined,
      retryable: adapter.fatalErrorRetryable,
    }))
  }

  /** Get a specific adapter by platform. */
  getAdapter(platform: Platform): BasePlatformAdapter | undefined {
    return this.adapters.get(platform)
  }

  /** Get the delivery router. */
  getDelivery(): DeliveryRouter {
    return this.delivery
  }

  /** Number of connected adapters. */
  get connectedCount(): number {
    let count = 0
    for (const adapter of this.adapters.values()) {
      if (adapter.isConnected) count++
    }
    return count
  }

  /** Total registered adapters. */
  get adapterCount(): number {
    return this.adapters.size
  }
}
