/**
 * Environment Variable Passthrough — Session-scoped sandbox allowlist.
 *
 * Ported from srcodes/hermes-agent/tools/env_passthrough.py.
 * Skills declaring required_environment_variables register vars here;
 * sandbox environments consult this before stripping env vars.
 */

import { join } from 'node:path'
import { readFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'

const _allowedEnvVars = new Set<string>()
let _configPassthrough: ReadonlySet<string> | null = null

/** Register env var names as allowed in sandboxed environments. */
export function registerEnvPassthrough(varNames: string | Iterable<string>): void {
  const items = typeof varNames === 'string' ? [varNames] : varNames
  for (const name of items) {
    const trimmed = name.trim()
    if (trimmed) _allowedEnvVars.add(trimmed)
  }
}

function _loadConfigPassthrough(): ReadonlySet<string> {
  if (_configPassthrough) return _configPassthrough
  const result = new Set<string>()
  try {
    const qubitHome = process.env.QUBIT_HOME ?? join(homedir(), '.qubit')
    const configPath = join(qubitHome, 'config.yaml')
    if (existsSync(configPath)) {
      const raw = readFileSync(configPath, 'utf-8')
      // Simple YAML extraction for terminal.env_passthrough array
      const match = raw.match(/env_passthrough:\s*\n((?:\s+-\s+.+\n?)*)/)
      if (match) {
        for (const line of match[1].split('\n')) {
          const item = line.replace(/^\s*-\s*/, '').trim()
          if (item) result.add(item)
        }
      }
    }
  } catch { /* config unavailable */ }
  _configPassthrough = result
  return _configPassthrough
}

/** Check if a var is allowed to pass through to sandboxes. */
export function isEnvPassthrough(varName: string): boolean {
  return _allowedEnvVars.has(varName) || _loadConfigPassthrough().has(varName)
}

/** Get all passthrough var names. */
export function getAllPassthrough(): ReadonlySet<string> {
  return new Set([..._allowedEnvVars, ..._loadConfigPassthrough()])
}

/** Reset skill-scoped allowlist (e.g. on session reset). */
export function clearEnvPassthrough(): void {
  _allowedEnvVars.clear()
}

/** Force re-read of config on next access (for testing). */
export function resetConfigCache(): void {
  _configPassthrough = null
}
