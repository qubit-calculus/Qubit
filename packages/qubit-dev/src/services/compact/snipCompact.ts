import type { Message } from '../../types/message.js'

export const SNIP_TOOL_NAME = 'snip'

export function snipCompactIfNeeded(
  messages: Message[],
  _options?: { force?: boolean },
): {
  messages: Message[]
  tokensFreed: number
  boundaryMessage?: Message
} {
  return {
    messages,
    tokensFreed: 0,
  }
}

export function isSnipMarkerMessage(
  message: { subtype?: string } | null | undefined,
): boolean {
  return message?.subtype === 'snip_marker'
}

export function isSnipRuntimeEnabled(): boolean {
  return false
}

export function shouldNudgeForSnips(): boolean {
  return false
}