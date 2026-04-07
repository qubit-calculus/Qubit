import { dispatchUdsMessage, getUdsMessagingSocketPath } from './udsMessaging.js'

export type LiveSessionInfo = {
  kind?: string
  sessionId?: string
}

export async function sendToUdsSocket(
  socketPath: string,
  message: string,
): Promise<void> {
  if (socketPath === getUdsMessagingSocketPath()) {
    await dispatchUdsMessage(message)
  }
}

export async function listAllLiveSessions(): Promise<LiveSessionInfo[]> {
  return []
}