import type { Message } from '../../types/message.js'

export function projectSnippedView(messages: Message[]): Message[] {
  return messages
}

export function isSnipBoundaryMessage(
  message: { subtype?: string } | null | undefined,
): boolean {
  return message?.subtype === 'snip_boundary'
}