// ─── Status Feed ──────────────────────────────────────────────────────────────
// Structured status events for inline UI rendering.
// Reference: Hermes injects inline progress indicators (💻 pwd);
//            Claude Code defines HookProgressEvent for tool execution tracking.

export type StatusPhase =
  | 'tool-starting'
  | 'tool-running'
  | 'tool-completed'
  | 'tool-failed'
  | 'critic-running'
  | 'budget-limited'
  | 'learning'

export interface StatusEvent {
  phase: StatusPhase
  toolName?: string
  message: string
  durationMs?: number
  timestamp: number
}

export function makeStatusEvent(
  phase: StatusPhase,
  message: string,
  toolName?: string,
  durationMs?: number,
): StatusEvent {
  return { phase, toolName, message, durationMs, timestamp: Date.now() }
}

/**
 * Format a status event for terminal display using ANSI codes.
 * Renders inline: spinner while running, checkmark/cross on completion.
 */
export function formatStatusForTerminal(event: StatusEvent): string {
  const prefix = statusPrefix(event.phase)
  const duration = event.durationMs != null ? ` (${(event.durationMs / 1000).toFixed(1)}s)` : ''
  return `${prefix} ${event.message}${duration}`
}

function statusPrefix(phase: StatusPhase): string {
  switch (phase) {
    case 'tool-starting': return '\x1b[33m⟳\x1b[0m'  // yellow spinner
    case 'tool-running': return '\x1b[33m⟳\x1b[0m'
    case 'tool-completed': return '\x1b[32m✓\x1b[0m'  // green check
    case 'tool-failed': return '\x1b[31m✗\x1b[0m'     // red cross
    case 'critic-running': return '\x1b[35m◆\x1b[0m'  // magenta diamond
    case 'budget-limited': return '\x1b[33m⚠\x1b[0m'  // yellow warning
    case 'learning': return '\x1b[36m◈\x1b[0m'        // cyan diamond
  }
}
