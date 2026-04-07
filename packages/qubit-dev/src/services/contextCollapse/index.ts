import type { Message } from '../../types/message.js'

type ContextCollapseHealth = {
  totalSpawns: number
  totalErrors: number
  totalEmptySpawns: number
  emptySpawnWarningEmitted: boolean
}

type ContextCollapseStats = {
  collapsedSpans: number
  collapsedMessages: number
  stagedSpans: number
  health: ContextCollapseHealth
}

const DEFAULT_STATS: ContextCollapseStats = {
  collapsedSpans: 0,
  collapsedMessages: 0,
  stagedSpans: 0,
  health: {
    totalSpawns: 0,
    totalErrors: 0,
    totalEmptySpawns: 0,
    emptySpawnWarningEmitted: false,
  },
}

const subscribers = new Set<() => void>()

export function subscribe(callback: () => void): () => void {
  subscribers.add(callback)
  return () => subscribers.delete(callback)
}

export function getStats(): ContextCollapseStats {
  return DEFAULT_STATS
}

export function isContextCollapseEnabled(): boolean {
  return false
}

export function resetContextCollapse(): void {
  for (const subscriber of subscribers) {
    subscriber()
  }
}

export async function applyCollapsesIfNeeded(
  messages: Message[],
  _toolUseContext?: unknown,
  _querySource?: unknown,
): Promise<{ messages: Message[] }> {
  return { messages }
}

export function recoverFromOverflow(
  messages: Message[],
  _querySource?: unknown,
): {
  messages: Message[]
  committed: number
} {
  return {
    messages,
    committed: 0,
  }
}