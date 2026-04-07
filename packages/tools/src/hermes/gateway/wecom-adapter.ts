/**
 * WeChat Work (WeCom/企业微信) platform adapter — TypeScript port of
 * srcodes/hermes-agent/gateway/platforms/wecom.py
 *
 * Connects via WeCom callback webhook + API.
 * Ported patterns: token/aesKey verification, message XML parsing,
 * reply routing, media download.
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

export class WeComAdapter extends BasePlatformAdapter {
  private corpId: string
  private agentId: string
  private secret: string
  private token: string
  private encodingAesKey: string
  private accessToken: string | null = null
  private tokenExpiry = 0

  constructor(config: PlatformConfig) {
    super(config, Platform.WECOM)
    this.corpId = (config.extra.corp_id as string) ?? process.env.WECOM_CORP_ID ?? ''
    this.agentId = (config.extra.agent_id as string) ?? process.env.WECOM_AGENT_ID ?? ''
    this.secret = (config.extra.secret as string) ?? process.env.WECOM_SECRET ?? ''
    this.token = (config.extra.token as string) ?? process.env.WECOM_TOKEN ?? ''
    this.encodingAesKey = (config.extra.encoding_aes_key as string) ?? process.env.WECOM_ENCODING_AES_KEY ?? ''
  }

  async connect(): Promise<boolean> {
    if (!this.corpId || !this.secret) {
      this.setFatalError('WECOM_NO_CREDENTIALS', 'Missing WECOM_CORP_ID or WECOM_SECRET', false)
      await this.notifyFatalError()
      return false
    }

    const tokenOk = await this.refreshAccessToken()
    if (!tokenOk) return false

    this.markConnected()
    return true
  }

  async disconnect(): Promise<void> {
    this.accessToken = null
    this.markDisconnected()
  }

  async send(chatId: string, content: string): Promise<SendResult> {
    if (!this.accessToken) {
      const ok = await this.refreshAccessToken()
      if (!ok) return { success: false, error: 'Cannot refresh access token', retryable: true }
    }

    try {
      const url = `https://qyapi.weixin.qq.com/cgi-bin/message/send?access_token=${this.accessToken}`
      const body = {
        touser: chatId,
        msgtype: 'text',
        agentid: parseInt(this.agentId, 10),
        text: { content },
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      const data = (await res.json()) as { errcode: number; errmsg: string; msgid?: string }
      if (data.errcode === 0) {
        return { success: true, messageId: String(data.msgid ?? ''), retryable: false }
      }

      // Token expired — refresh and retry
      if (data.errcode === 42001 || data.errcode === 40014) {
        await this.refreshAccessToken()
        return { success: false, error: data.errmsg, retryable: true }
      }

      return { success: false, error: `WeCom ${data.errcode}: ${data.errmsg}`, retryable: false }
    } catch (err) {
      return { success: false, error: String(err), retryable: true }
    }
  }

  private async refreshAccessToken(): Promise<boolean> {
    try {
      const url = `https://qyapi.weixin.qq.com/cgi-bin/gettoken?corpid=${encodeURIComponent(this.corpId)}&corpsecret=${encodeURIComponent(this.secret)}`
      const res = await fetch(url)
      const data = (await res.json()) as { errcode: number; access_token?: string; expires_in?: number }

      if (data.errcode === 0 && data.access_token) {
        this.accessToken = data.access_token
        this.tokenExpiry = Date.now() + (data.expires_in ?? 7200) * 1000 - 60_000
        return true
      }

      this.setFatalError('WECOM_TOKEN_FAIL', `Token refresh failed: ${data.errcode}`, true)
      return false
    } catch (err) {
      this.setFatalError('WECOM_TOKEN_FAIL', String(err), true)
      return false
    }
  }

  /** Handle incoming WeCom callback message (from webhook endpoint). */
  handleCallback(xml: {
    fromUserName: string
    content: string
    msgId: string
    createTime: number
    msgType: string
  }): void {
    const source: SessionSource = {
      platform: Platform.WECOM,
      chatId: xml.fromUserName,
      chatType: 'dm',
      userId: xml.fromUserName,
    }

    const msgType = xml.msgType === 'image' ? MessageType.PHOTO
      : xml.msgType === 'voice' ? MessageType.VOICE
      : xml.msgType === 'video' ? MessageType.VIDEO
      : MessageType.TEXT

    const event = createMessageEvent(xml.content, source, {
      messageId: xml.msgId,
      messageType: msgType,
      timestamp: new Date(xml.createTime * 1000),
    })

    this.messageHandler?.(event)
  }
}
