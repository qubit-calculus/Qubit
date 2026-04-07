/**
 * Website Policy — URL blocklist enforcement.
 *
 * Ported from srcodes/hermes-agent/tools/website_policy.py.
 * Provides user-managed domain blocklist (config.yaml + shared list files)
 * with cached policy (30s TTL) so web/browser tools enforce URL access policy.
 */

import { join } from 'node:path'
import { readFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'

const CACHE_TTL_MS = 30_000

interface BlocklistPolicy {
  enabled: boolean
  domains: string[]
  sharedFiles: string[]
}

let _cachedPolicy: BlocklistPolicy | null = null
let _cachedDomains: Set<string> | null = null
let _cachedAt = 0

export class WebsitePolicyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'WebsitePolicyError'
  }
}

function normalizeHost(host: string): string {
  return (host || '').trim().toLowerCase().replace(/\.$/, '')
}

function normalizeRule(rule: string): string | null {
  let value = rule.trim().toLowerCase()
  if (!value || value.startsWith('#')) return null
  if (value.includes('://')) {
    try {
      const parsed = new URL(value)
      value = parsed.hostname || parsed.pathname
    } catch {
      return null
    }
  }
  value = value.split('/')[0].trim().replace(/\.$/, '')
  if (value.startsWith('www.')) value = value.slice(4)
  return value || null
}

function loadSharedFileRules(path: string): string[] {
  try {
    const raw = readFileSync(path, 'utf-8')
    const rules: string[] = []
    for (const line of raw.split('\n')) {
      const normalized = normalizeRule(line)
      if (normalized) rules.push(normalized)
    }
    return rules
  } catch {
    return []
  }
}

function loadPolicy(): { policy: BlocklistPolicy; domains: Set<string> } {
  const now = Date.now()
  if (_cachedPolicy && _cachedDomains && (now - _cachedAt) < CACHE_TTL_MS) {
    return { policy: _cachedPolicy, domains: _cachedDomains }
  }

  const qubitHome = process.env.QUBIT_HOME ?? join(homedir(), '.qubit')
  const configPath = join(qubitHome, 'config.yaml')

  let policy: BlocklistPolicy = { enabled: false, domains: [], sharedFiles: [] }

  if (existsSync(configPath)) {
    try {
      const raw = readFileSync(configPath, 'utf-8')
      // Simple YAML parsing for website_blocklist section
      const blocklistMatch = raw.match(/website_blocklist:\s*\n((?:\s+.+\n?)*)/)
      if (blocklistMatch) {
        const section = blocklistMatch[1]
        policy.enabled = /enabled:\s*true/i.test(section)
        const domainsMatch = section.match(/domains:\s*\n((?:\s+-\s+.+\n?)*)/)
        if (domainsMatch) {
          policy.domains = domainsMatch[1].split('\n')
            .map(l => l.replace(/^\s*-\s*/, '').trim())
            .filter(Boolean)
        }
        const filesMatch = section.match(/shared_files:\s*\n((?:\s+-\s+.+\n?)*)/)
        if (filesMatch) {
          policy.sharedFiles = filesMatch[1].split('\n')
            .map(l => l.replace(/^\s*-\s*/, '').trim())
            .filter(Boolean)
        }
      }
    } catch { /* policy unavailable */ }
  }

  const domains = new Set<string>()
  for (const d of policy.domains) {
    const n = normalizeRule(d)
    if (n) domains.add(n)
  }
  for (const file of policy.sharedFiles) {
    const fullPath = file.startsWith('/') ? file : join(qubitHome, file)
    for (const rule of loadSharedFileRules(fullPath)) {
      domains.add(rule)
    }
  }

  _cachedPolicy = policy
  _cachedDomains = domains
  _cachedAt = now
  return { policy, domains }
}

/** Check if a URL is allowed by website policy. Returns null if allowed, error message if blocked. */
export function checkWebsiteAccess(url: string): string | null {
  const { policy, domains } = loadPolicy()
  if (!policy.enabled || domains.size === 0) return null

  try {
    const parsed = new URL(url)
    const host = normalizeHost(parsed.hostname)
    if (!host) return null

    for (const rule of domains) {
      // Exact match or wildcard subdomain match
      if (host === rule || host.endsWith('.' + rule)) {
        return `Blocked by website policy: ${url} matches rule "${rule}"`
      }
      // fnmatch-style glob
      if (rule.includes('*')) {
        const regex = new RegExp('^' + rule.replace(/\./g, '\\.').replace(/\*/g, '.*') + '$')
        if (regex.test(host)) {
          return `Blocked by website policy: ${url} matches pattern "${rule}"`
        }
      }
    }
  } catch {
    return null // Invalid URL — let the fetch fail naturally
  }

  return null
}

/** Reset policy cache (for testing). */
export function resetPolicyCache(): void {
  _cachedPolicy = null
  _cachedDomains = null
  _cachedAt = 0
}
