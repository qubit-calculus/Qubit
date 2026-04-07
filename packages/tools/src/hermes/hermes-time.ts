/**
 * Timezone-aware clock for Qubit — TypeScript port of
 * srcodes/hermes-agent/hermes_time.py
 *
 * Provides a single `now()` helper that returns a Date in the
 * user's configured IANA timezone.
 *
 * Resolution order:
 *   1. QUBIT_TIMEZONE environment variable
 *   2. timezone key in ~/.qubit/config.yaml
 *   3. Falls back to server local time
 */

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getQubitHome } from './hermes-paths'

// ── Cache ────────────────────────────────────────────────────────────────────

let _cachedTzName: string | null = null
let _cacheResolved = false

function resolveTimezoneName(): string {
  // 1. Environment variable (highest priority)
  const tzEnv = (process.env.QUBIT_TIMEZONE ?? '').trim()
  if (tzEnv) return tzEnv

  // 2. config.yaml timezone key
  try {
    const configPath = join(getQubitHome(), 'config.yaml')
    if (existsSync(configPath)) {
      const content = readFileSync(configPath, 'utf-8')
      const match = content.match(/^timezone:\s*["']?([^\n"']+)["']?\s*$/m)
      if (match) {
        const tz = match[1].trim()
        if (tz) return tz
      }
    }
  } catch { /* ignore */ }

  return ''
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Get the configured IANA timezone name, or empty string for server-local.
 */
export function getTimezoneName(): string {
  if (!_cacheResolved) {
    _cachedTzName = resolveTimezoneName()
    _cacheResolved = true
  }
  return _cachedTzName || ''
}

/**
 * Return the current time as a Date object.
 * Always returns a standard JS Date (UTC internally).
 *
 * Use `formatTime()` to display in the configured timezone.
 */
export function now(): Date {
  return new Date()
}

/**
 * Format a Date in the user's configured timezone.
 * Falls back to server-local if no timezone is configured.
 */
export function formatTime(date: Date, options?: Intl.DateTimeFormatOptions): string {
  const tz = getTimezoneName()
  const opts: Intl.DateTimeFormatOptions = {
    ...options,
    ...(tz ? { timeZone: tz } : {}),
  }

  try {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      ...opts,
    }).format(date)
  } catch {
    // Invalid timezone — fall back to local
    return date.toLocaleString()
  }
}

/**
 * Get a short time string (HH:MM) in the configured timezone.
 */
export function shortTime(date?: Date): string {
  const d = date ?? new Date()
  const tz = getTimezoneName()
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      ...(tz ? { timeZone: tz } : {}),
    }).format(d)
  } catch {
    return d.toTimeString().slice(0, 5)
  }
}

/**
 * Clear the cached timezone. Used by tests and after config changes.
 */
export function resetTimezoneCache(): void {
  _cachedTzName = null
  _cacheResolved = false
}
