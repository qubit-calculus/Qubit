/**
 * Hermes home path resolution — TypeScript port of
 * srcodes/hermes-agent/hermes_constants.py
 *
 * Import-safe module with no dependencies. Provides the single source
 * of truth for QUBIT_HOME / data directory layout.
 */

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

// ── Home directory ───────────────────────────────────────────────────────────

/**
 * Return the Qubit home directory (default: ~/.qubit).
 * Reads QUBIT_HOME env var, falls back to ~/.qubit.
 */
export function getQubitHome(): string {
  return process.env.QUBIT_HOME ?? join(homedir(), '.qubit')
}

/**
 * Return the optional-skills directory, honoring package-manager overrides.
 * Packaged installs may ship optional-skills outside the workspace and
 * expose it via QUBIT_OPTIONAL_SKILLS.
 */
export function getOptionalSkillsDir(fallback?: string): string {
  const override = (process.env.QUBIT_OPTIONAL_SKILLS ?? '').trim()
  if (override) return override
  if (fallback) return fallback
  return join(getQubitHome(), 'optional-skills')
}

/**
 * Resolve a Qubit subdirectory with backward compatibility.
 *
 * New installs get the consolidated layout (e.g. `cache/images`).
 * Existing installs that already have the old path (e.g. `image_cache`)
 * keep using it — no migration required.
 */
export function getQubitDir(newSubpath: string, oldName: string): string {
  const home = getQubitHome()
  const oldPath = join(home, oldName)
  if (existsSync(oldPath)) return oldPath
  return join(home, newSubpath)
}

/**
 * Return a user-friendly display string for the current QUBIT_HOME.
 * Uses ~/ shorthand for readability.
 */
export function displayQubitHome(): string {
  const home = getQubitHome()
  const userHome = homedir()
  if (home.startsWith(userHome)) {
    return '~/' + home.slice(userHome.length + 1)
  }
  return home
}

// ── Reasoning effort ─────────────────────────────────────────────────────────

export const VALID_REASONING_EFFORTS = ['xhigh', 'high', 'medium', 'low', 'minimal'] as const
export type ReasoningEffort = (typeof VALID_REASONING_EFFORTS)[number]

export interface ReasoningConfig {
  enabled: boolean
  effort?: ReasoningEffort
}

/**
 * Parse a reasoning effort level string into a config object.
 * Returns undefined for empty/unrecognized input (caller uses default).
 */
export function parseReasoningEffort(effort: string): ReasoningConfig | undefined {
  const trimmed = effort?.trim()?.toLowerCase()
  if (!trimmed) return undefined
  if (trimmed === 'none') return { enabled: false }
  if ((VALID_REASONING_EFFORTS as readonly string[]).includes(trimmed)) {
    return { enabled: true, effort: trimmed as ReasoningEffort }
  }
  return undefined
}

// ── Well-known API URLs ──────────────────────────────────────────────────────

export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1'
export const AI_GATEWAY_BASE_URL = 'https://ai-gateway.vercel.sh/v1'
export const NOUS_API_BASE_URL = 'https://inference-api.nousresearch.com/v1'
