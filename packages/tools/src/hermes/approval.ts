/**
 * Dangerous Command Approval — Detection + session-scoped state.
 *
 * Ported from srcodes/hermes-agent/tools/approval.py.
 * Detects dangerous shell patterns (rm -rf, chmod 777, SQL DROP, etc.)
 * and manages per-session approval state.
 */

export interface DangerousMatch {
  pattern: string
  description: string
  command: string
}

const DANGEROUS_PATTERNS: Array<[RegExp, string]> = [
  [/\brm\s+(-[^\s]*\s+)*\//, 'delete in root path'],
  [/\brm\s+-[^\s]*r/, 'recursive delete'],
  [/\brm\s+--recursive\b/, 'recursive delete (long flag)'],
  [/\bchmod\s+(-[^\s]*\s+)*(777|666|o\+[rwx]*w|a\+[rwx]*w)\b/, 'world/other-writable permissions'],
  [/\bchown\s+(-[^\s]*)?R\s+root/, 'recursive chown to root'],
  [/\bmkfs\b/, 'format filesystem'],
  [/\bdd\s+.*if=/, 'disk copy'],
  [/>\s*\/dev\/sd/, 'write to block device'],
  [/\bDROP\s+(TABLE|DATABASE)\b/i, 'SQL DROP'],
  [/\bDELETE\s+FROM\b(?!.*\bWHERE\b)/i, 'SQL DELETE without WHERE'],
  [/\bTRUNCATE\s+(TABLE)?\s*\w/i, 'SQL TRUNCATE'],
  [/>\s*\/etc\//, 'overwrite system config'],
  [/\bsystemctl\s+(stop|disable|mask)\b/, 'stop/disable system service'],
  [/\bkill\s+-9\s+-1\b/, 'kill all processes'],
  [/\bpkill\s+-9\b/, 'force kill processes'],
  [/:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/, 'fork bomb'],
  [/\b(bash|sh|zsh|ksh)\s+-[^\s]*c(\s+|$)/, 'shell command via -c flag'],
  [/\b(python[23]?|perl|ruby|node)\s+-[ec]\s+/, 'script execution via -e/-c flag'],
  [/\b(curl|wget)\b.*\|\s*(ba)?sh\b/, 'pipe remote content to shell'],
  [/\bxargs\s+.*\brm\b/, 'xargs with rm'],
  [/\bfind\b.*-exec\s+(\/\S*\/)?rm\b/, 'find -exec rm'],
  [/\bfind\b.*-delete\b/, 'find -delete'],
  [/\b(cp|mv|install)\b.*\s\/etc\//, 'copy/move file into /etc/'],
  [/\bsed\s+-[^\s]*i.*\s\/etc\//, 'in-place edit of system config'],
]

/** Detect dangerous patterns in a shell command. Returns first match or null. */
export function detectDangerousCommand(command: string): DangerousMatch | null {
  const lower = command.toLowerCase()
  for (const [pattern, description] of DANGEROUS_PATTERNS) {
    if (pattern.test(lower)) {
      return { pattern: pattern.source, description, command }
    }
  }
  return null
}

// ── Per-session approval state ────────────────────────────────────────────

const _approvedCommands = new Map<string, Set<string>>()

/** Approve a command description for a session. */
export function approveCommand(sessionKey: string, description: string): void {
  if (!_approvedCommands.has(sessionKey)) {
    _approvedCommands.set(sessionKey, new Set())
  }
  _approvedCommands.get(sessionKey)!.add(description)
}

/** Check if a command description was already approved for this session. */
export function isApproved(sessionKey: string, description: string): boolean {
  return _approvedCommands.get(sessionKey)?.has(description) ?? false
}

/** Clear all approvals for a session. */
export function clearApprovals(sessionKey: string): void {
  _approvedCommands.delete(sessionKey)
}

/** Clear all session state. */
export function clearAllApprovals(): void {
  _approvedCommands.clear()
}
