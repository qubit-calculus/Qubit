/**
 * SMS platform adapter (Twilio) — TypeScript port of
 * srcodes/hermes-agent/gateway/platforms/sms.py
 *
 * Uses Twilio API for outbound, webhook for inbound.
 */

import {
  BasePlatformAdapter,
  Platform,
  createMessageEvent,
  type PlatformConfig,
  type SendResult,
  type SessionSource,
} from './platform-adapter'

export class SmsAdapter extends BasePlatformAdapter {
  private accountSid: string
  private authToken: string
  private fromNumber: string

  constructor(config: PlatformConfig) {
    super(config, Platform.SMS)
    this.accountSid = (config.extra.account_sid as string) ?? process.env.TWILIO_ACCOUNT_SID ?? ''
    this.authToken = (config.extra.auth_token as string) ?? process.env.TWILIO_AUTH_TOKEN ?? ''
    this.fromNumber = (config.extra.from_number as string) ?? process.env.TWILIO_FROM_NUMBER ?? ''
  }

  async connect(): Promise<boolean> {
    if (!this.accountSid || !this.authToken || !this.fromNumber) {
      this.setFatalError('SMS_NO_CREDENTIALS', 'Missing Twilio credentials (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER)', false)
      await this.notifyFatalError()
      return false
    }

    this.markConnected()
    return true
  }

  async disconnect(): Promise<void> {
    this.markDisconnected()
  }

  async send(chatId: string, content: string): Promise<SendResult> {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`
    const auth = btoa(`${this.accountSid}:${this.authToken}`)

    try {
      const body = new URLSearchParams({
        To: chatId,
        From: this.fromNumber,
        Body: content.slice(0, 1600), // SMS limit
      })

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      })

      const data = (await res.json()) as { sid?: string; error_code?: number; message?: string }
      if (res.ok && data.sid) {
        return { success: true, messageId: data.sid, retryable: false }
      }

      return {
        success: false,
        error: `Twilio ${data.error_code}: ${data.message}`,
        retryable: (res.status >= 500),
      }
    } catch (err) {
      return { success: false, error: String(err), retryable: true }
    }
  }

  /** Handle incoming Twilio webhook (POST from Twilio). */
  handleWebhook(params: {
    From: string
    Body: string
    MessageSid: string
    NumMedia?: string
    MediaUrl0?: string
  }): void {
    const source: SessionSource = {
      platform: Platform.SMS,
      chatId: params.From,
      chatType: 'dm',
      userId: params.From,
    }

    const event = createMessageEvent(params.Body, source, {
      messageId: params.MessageSid,
    })

    this.messageHandler?.(event)
  }
}
