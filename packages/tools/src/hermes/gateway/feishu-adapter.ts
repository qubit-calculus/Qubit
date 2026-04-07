/**
 * Feishu/Lark platform adapter — TypeScript port of
 * srcodes/hermes-agent/gateway/platforms/feishu.py
 *
 * Connects via Feishu Event Subscription (webhook) + REST API.
 */

import {
  BasePlatformAdapter,
  Platform,
  MessageType,
  createMessageEvent,
  type PlatformConfig,
  type SendResult,
  type SessionSource,
} from './platform-adapter'

export class FeishuAdapter extends BasePlatformAdapter {
  private appId: string
  private appSecret: string
  private verificationToken: string
  private encryptKey: string
  private tenantAccessToken: string | null = null
  private tokenExpiry = 0

  constructor(config: PlatformConfig) {
    super(config, Platform.FEISHU)
    this.appId = (config.extra.app_id as string) ?? process.env.FEISHU_APP_ID ?? ''
    this.appSecret = (config.extra.app_secret as string) ?? process.env.FEISHU_APP_SECRET ?? ''
    this.verificationToken = (config.extra.verification_token as string) ?? process.env.FEISHU_VERIFICATION_TOKEN ?? ''
    this.encryptKey = (config.extra.encrypt_key as string) ?? process.env.FEISHU_ENCRYPT_KEY ?? ''
  }

  async connect(): Promise<boolean> {
    if (!this.appId || !this.appSecret) {
      this.setFatalError('FEISHU_NO_CREDENTIALS', 'Missing FEISHU_APP_ID or FEISHU_APP_SECRET', false)
      await this.notifyFatalError()
      return false
    }

    const ok = await this.refreshTenantToken()
    if (!ok) return false

    this.markConnected()
    return true
  }

  async disconnect(): Promise<void> {
    this.tenantAccessToken = null
    this.markDisconnected()
  }

  async send(chatId: string, content: string): Promise<SendResult> {
    if (!this.tenantAccessToken) {
      const ok = await this.refreshTenantToken()
      if (!ok) return { success: false, error: 'Token refresh failed', retryable: true }
    }

    try {
      const res = await fetch('https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=chat_id', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.tenantAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          receive_id: chatId,
          msg_type: 'text',
          content: JSON.stringify({ text: content }),
        }),
      })

      const data = (await res.json()) as { code: number; msg: string; data?: { message_id: string } }
      if (data.code === 0) {
        return { success: true, messageId: data.data?.message_id, retryable: false }
      }
      return { success: false, error: `Feishu ${data.code}: ${data.msg}`, retryable: data.code >= 99000 }
    } catch (err) {
      return { success: false, error: String(err), retryable: true }
    }
  }

  private async refreshTenantToken(): Promise<boolean> {
    try {
      const res = await fetch('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ app_id: this.appId, app_secret: this.appSecret }),
      })

      const data = (await res.json()) as { code: number; tenant_access_token?: string; expire?: number }
      if (data.code === 0 && data.tenant_access_token) {
        this.tenantAccessToken = data.tenant_access_token
        this.tokenExpiry = Date.now() + (data.expire ?? 7200) * 1000 - 60_000
        return true
      }

      this.setFatalError('FEISHU_TOKEN_FAIL', `Token refresh failed: ${data.code}`, true)
      return false
    } catch (err) {
      this.setFatalError('FEISHU_TOKEN_FAIL', String(err), true)
      return false
    }
  }

  /** Handle an incoming Feishu event callback. */
  handleEvent(event: {
    sender: { sender_id: { user_id: string }; sender_type: string }
    message: {
      message_id: string
      chat_id: string
      chat_type: string
      content: string
      message_type: string
    }
  }): void {
    const msg = event.message
    const source: SessionSource = {
      platform: Platform.FEISHU,
      chatId: msg.chat_id,
      chatType: msg.chat_type === 'group' ? 'group' : 'dm',
      userId: event.sender.sender_id.user_id,
    }

    let text: string
    try {
      const parsed = JSON.parse(msg.content)
      text = parsed.text ?? msg.content
    } catch {
      text = msg.content
    }

    const msgType = msg.message_type === 'image' ? MessageType.PHOTO
      : msg.message_type === 'audio' ? MessageType.AUDIO
      : MessageType.TEXT

    const msgEvent = createMessageEvent(text, source, {
      messageId: msg.message_id,
      messageType: msgType,
    })

    this.messageHandler?.(msgEvent)
  }
}
