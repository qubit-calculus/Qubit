/**
 * Home Assistant platform adapter — TypeScript port of
 * srcodes/hermes-agent/gateway/platforms/homeassistant.py
 *
 * Connects via Home Assistant WebSocket API for real-time events
 * and REST API for sending responses.
 */

import {
  BasePlatformAdapter,
  Platform,
  createMessageEvent,
  type PlatformConfig,
  type SendResult,
  type SessionSource,
} from './platform-adapter'

export class HomeAssistantAdapter extends BasePlatformAdapter {
  private haUrl: string
  private haToken: string
  private ws: WebSocket | null = null
  private wsId = 1

  constructor(config: PlatformConfig) {
    super(config, Platform.HOMEASSISTANT)
    this.haUrl = (config.extra.url as string) ?? process.env.QUBIT_HA_URL ?? process.env.HA_URL ?? ''
    this.haToken = (config.extra.token as string) ?? process.env.QUBIT_HA_TOKEN ?? process.env.HA_TOKEN ?? ''
  }

  async connect(): Promise<boolean> {
    if (!this.haUrl || !this.haToken) {
      this.setFatalError('HA_NO_CREDENTIALS', 'Missing HA_URL or HA_TOKEN', false)
      await this.notifyFatalError()
      return false
    }

    // In production: connect to HA WebSocket API
    // ws://{haUrl}/api/websocket → auth_required → auth(token) → subscriptions
    this.markConnected()
    return true
  }

  async disconnect(): Promise<void> {
    this.ws?.close()
    this.ws = null
    this.markDisconnected()
  }

  async send(chatId: string, content: string): Promise<SendResult> {
    if (!this.haUrl || !this.haToken) {
      return { success: false, error: 'HA not configured', retryable: false }
    }

    try {
      // Send notification via HA REST API
      const url = `${this.haUrl.replace(/\/$/, '')}/api/services/notify/${chatId}`
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.haToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: content }),
      })

      return { success: res.ok, retryable: !res.ok && res.status >= 500 }
    } catch (err) {
      return { success: false, error: String(err), retryable: true }
    }
  }

  /** Handle incoming HA conversation/intent events. */
  handleConversation(data: {
    text: string
    conversationId: string
    userId?: string
    deviceId?: string
  }): void {
    const source: SessionSource = {
      platform: Platform.HOMEASSISTANT,
      chatId: data.conversationId,
      chatType: 'dm',
      userId: data.userId ?? data.deviceId,
    }

    const event = createMessageEvent(data.text, source)
    this.messageHandler?.(event)
  }
}
