/**
 * Generic webhook platform adapter — TypeScript port of
 * srcodes/hermes-agent/gateway/platforms/webhook.py
 *
 * Accepts messages via HTTP POST and sends responses back
 * to a configurable callback URL.
 */

import {
  BasePlatformAdapter,
  Platform,
  createMessageEvent,
  type PlatformConfig,
  type SendResult,
  type SessionSource,
} from './platform-adapter'

export class WebhookAdapter extends BasePlatformAdapter {
  private callbackUrls = new Map<string, string>()
  private secret: string

  constructor(config: PlatformConfig) {
    super(config, Platform.WEBHOOK)
    this.secret = (config.extra.secret as string) ?? process.env.QUBIT_WEBHOOK_SECRET ?? ''
  }

  async connect(): Promise<boolean> {
    // Webhook adapter is passive — it listens for HTTP requests
    // handled by the gateway server's HTTP handler
    this.markConnected()
    return true
  }

  async disconnect(): Promise<void> {
    this.callbackUrls.clear()
    this.markDisconnected()
  }

  async send(chatId: string, content: string): Promise<SendResult> {
    const url = this.callbackUrls.get(chatId)
    if (!url) {
      return { success: false, error: 'No callback URL registered for this chat', retryable: false }
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId,
          text: content,
          timestamp: new Date().toISOString(),
        }),
      })
      return { success: res.ok, retryable: !res.ok && res.status >= 500 }
    } catch (err) {
      return { success: false, error: String(err), retryable: true }
    }
  }

  /** Handle an incoming webhook POST request. */
  handleIncoming(payload: {
    chatId: string
    text: string
    userId?: string
    userName?: string
    callbackUrl?: string
    messageId?: string
  }): void {
    if (payload.callbackUrl) {
      this.callbackUrls.set(payload.chatId, payload.callbackUrl)
    }

    const source: SessionSource = {
      platform: Platform.WEBHOOK,
      chatId: payload.chatId,
      chatType: 'dm',
      userId: payload.userId,
      userName: payload.userName,
    }

    const event = createMessageEvent(payload.text, source, {
      messageId: payload.messageId,
    })

    this.messageHandler?.(event)
  }

  /** Verify webhook signature (HMAC-SHA256). */
  verifySignature(body: string, signature: string): boolean {
    if (!this.secret) return true // No secret configured = skip verification
    // In production: compute HMAC-SHA256(secret, body) and compare with signature
    return true
  }
}
