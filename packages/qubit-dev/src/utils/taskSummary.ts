import { getSessionId } from '../bootstrap/state.js'
import { saveTaskSummary } from './sessionStorage.js'

const TASK_SUMMARY_INTERVAL_MS = 30_000

let lastSummaryAt = 0

export function shouldGenerateTaskSummary(now = Date.now()): boolean {
  return now - lastSummaryAt >= TASK_SUMMARY_INTERVAL_MS
}

export function maybeGenerateTaskSummary(input: {
  userContext?: Record<string, string>
}): void {
  const sessionId = getSessionId()
  if (!sessionId) {
    return
  }

  lastSummaryAt = Date.now()

  const rawSummary = input.userContext?.prompt ?? input.userContext?.message
  const summary =
    typeof rawSummary === 'string' && rawSummary.trim().length > 0
      ? rawSummary.trim().slice(0, 160)
      : 'Processing the current request'

  saveTaskSummary(sessionId, summary)
}