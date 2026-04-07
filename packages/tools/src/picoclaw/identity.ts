/**
 * Canonical user identity — ported from picoclaw/pkg/identity/
 * Format: "platform:id" (platform lowercased, id trimmed).
 */

// ── Types ────────────────────────────────────────────────────────────────────

export interface Sender {
  platformId: string
  username?: string
  platform?: string
}

// ── Core ─────────────────────────────────────────────────────────────────────

/**
 * Build canonical identity string.
 */
export function canonicalId(platform: string, id: string): string {
  return `${platform.toLowerCase()}:${id.trim()}`
}

/**
 * Parse a canonical identity string.
 */
export function parseCanonicalId(
  canonical: string,
): { platform: string; id: string } | null {
  const idx = canonical.indexOf(':')
  if (idx < 1) return null
  return {
    platform: canonical.slice(0, idx).toLowerCase(),
    id: canonical.slice(idx + 1).trim(),
  }
}

/**
 * Check if a sender matches an allowed identity entry.
 *
 * Supports 4 formats (backward-compatible):
 *   "123456"          → exact match on sender.platformId
 *   "@alice"          → exact match on sender.username
 *   "123456|alice"    → match on platformId OR username
 *   "telegram:123456" → canonical format (case-insensitive)
 */
export function matchAllowed(sender: Sender, allowed: string[]): boolean {
  for (const entry of allowed) {
    if (matchEntry(sender, entry)) return true
  }
  return false
}

function matchEntry(sender: Sender, entry: string): boolean {
  const trimmed = entry.trim()
  if (!trimmed) return false

  // Canonical format: "platform:id"
  const colonIdx = trimmed.indexOf(':')
  if (colonIdx > 0 && !isNumericPrefix(trimmed, colonIdx)) {
    const platform = trimmed.slice(0, colonIdx).toLowerCase()
    const id = trimmed.slice(colonIdx + 1).trim()
    return (
      sender.platform?.toLowerCase() === platform &&
      sender.platformId === id
    )
  }

  // Legacy: "@username"
  if (trimmed.startsWith('@')) {
    return sender.username === trimmed.slice(1)
  }

  // Legacy: "id|username"
  const pipeIdx = trimmed.indexOf('|')
  if (pipeIdx > 0) {
    const id = trimmed.slice(0, pipeIdx)
    const user = trimmed.slice(pipeIdx + 1)
    return sender.platformId === id || sender.username === user
  }

  // Legacy: bare platform ID
  return sender.platformId === trimmed
}

/** Returns true if the string before colonIdx is all digits */
function isNumericPrefix(s: string, colonIdx: number): boolean {
  for (let i = 0; i < colonIdx; i++) {
    if (s.charCodeAt(i) < 48 || s.charCodeAt(i) > 57) return false
  }
  return true
}
