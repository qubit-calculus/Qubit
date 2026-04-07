import { tmpdir } from 'os'
import { join } from 'path'

let socketPath = join(tmpdir(), `qubit-dev-${process.pid}.sock`)
let onEnqueue: (() => void) | undefined

export async function startUdsMessaging(
  nextSocketPath: string,
  _options?: { isExplicit?: boolean },
): Promise<void> {
  socketPath = nextSocketPath
  process.env.QUBIT_DEV_MESSAGING_SOCKET = socketPath
}

export function getDefaultUdsSocketPath(): string {
  return join(tmpdir(), `qubit-dev-${process.pid}.sock`)
}

export function getUdsMessagingSocketPath(): string {
  return socketPath
}

export function setOnEnqueue(callback: () => void): void {
  onEnqueue = callback
}

export async function dispatchUdsMessage(_message: string): Promise<void> {
  onEnqueue?.()
}