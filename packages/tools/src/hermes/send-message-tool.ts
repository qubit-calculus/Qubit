/**
 * Send Message Tool — Cross-channel messaging via platform adapters.
 *
 * Ported from srcodes/hermes-agent/tools/send_message_tool.py.
 * Sends messages to Telegram, Discord, Slack, WhatsApp, Signal, etc.
 * Supports listing available targets and resolving channel names.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import { isInterrupted } from './interrupt.js'

const SUPPORTED_PLATFORMS = [
  'telegram', 'discord', 'slack', 'whatsapp', 'signal',
  'matrix', 'mattermost', 'email', 'sms',
] as const

const sendMessageSchema = z.object({
  action: z.enum(['send', 'list']).default('send')
    .describe("'send' sends a message, 'list' returns available channels/contacts"),
  target: z.string().optional()
    .describe("Delivery target. Format: 'platform', 'platform:#channel', 'platform:chat_id'. Examples: 'telegram', 'discord:#bot-home', 'slack:#engineering'"),
  message: z.string().optional()
    .describe('The message text to send'),
})

export type PlatformSendFn = (platform: string, chatId: string, message: string, opts?: {
  threadId?: string
}) => Promise<{ success: boolean; note?: string; error?: string }>

export type PlatformListFn = () => Promise<Array<{
  platform: string
  name: string
  chatId: string
}>>

export type ChannelResolveFn = (platform: string, name: string) => Promise<string | null>

export class SendMessageTool extends BaseTool<typeof sendMessageSchema> {
  readonly name = 'send_message'
  readonly description = `Send a message to any connected messaging platform.
When user asks to send to a specific channel, call with action='list' first to see available targets.
Supports: ${SUPPORTED_PLATFORMS.join(', ')}`
  readonly inputSchema = sendMessageSchema
  readonly permission = 'default' as const

  /** Injected by gateway at startup */
  onSend?: PlatformSendFn
  onList?: PlatformListFn
  onResolve?: ChannelResolveFn

  async execute(input: z.infer<typeof sendMessageSchema>, _ctx: ToolExecutionContext): Promise<ToolResult> {
    if (isInterrupted()) return this.err('Interrupted')

    if (input.action === 'list') {
      return this._handleList()
    }
    return this._handleSend(input.target, input.message)
  }

  private async _handleList(): Promise<ToolResult> {
    if (!this.onList) return this.err('No platform adapter connected')
    const targets = await this.onList()
    if (!targets.length) return this.ok('No messaging targets available.')
    const lines = targets.map(t => `- ${t.platform}: ${t.name} (${t.chatId})`)
    return this.ok(`Available targets:\n${lines.join('\n')}`)
  }

  private async _handleSend(target?: string, message?: string): Promise<ToolResult> {
    if (!target || !message) return this.err("Both 'target' and 'message' are required")
    if (!this.onSend) return this.err('No platform adapter connected')

    const parts = target.split(':', 2)
    const platform = parts[0].trim().toLowerCase()
    let channelRef = parts[1]?.trim() ?? null

    if (!SUPPORTED_PLATFORMS.includes(platform as typeof SUPPORTED_PLATFORMS[number])) {
      return this.err(`Unknown platform: ${platform}. Available: ${SUPPORTED_PLATFORMS.join(', ')}`)
    }

    // Resolve human-friendly channel name to ID
    let chatId = channelRef
    if (channelRef && this.onResolve && channelRef.startsWith('#')) {
      const resolved = await this.onResolve(platform, channelRef)
      if (!resolved) return this.err(`Could not resolve '${channelRef}' on ${platform}. Use action='list' to see available targets.`)
      chatId = resolved
    }

    if (!chatId) {
      return this.err(`No channel specified for ${platform}. Use action='list' to see available targets.`)
    }

    const result = await this.onSend(platform, chatId, message)
    if (result.success) {
      return this.ok(result.note ?? `Sent to ${platform}:${chatId}`)
    }
    return this.err(result.error ?? 'Send failed')
  }
}
