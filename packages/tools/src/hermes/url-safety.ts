/**
 * URL Safety — SSRF protection for URL validation.
 *
 * Transcribed from srcodes/hermes-agent/tools/url_safety.py.
 * Blocks requests to private/internal network addresses to prevent
 * Server-Side Request Forgery attacks.
 *
 * This is a utility module, not a tool. Used by browser, vision, and
 * web tools to validate URLs before fetching.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import { resolve as dnsResolve } from 'node:dns/promises'

// ── Constants (from url_safety.py) ─────────────────────────────────────────

const BLOCKED_HOSTNAMES = new Set([
  'metadata.google.internal',
  'metadata.goog',
])

/** Private/reserved IP ranges to block (CIDR). */
const PRIVATE_RANGES = [
  { prefix: '10.', mask: 8 },
  { prefix: '172.', mask: 12, min: 16, max: 31 },
  { prefix: '192.168.', mask: 16 },
  { prefix: '127.', mask: 8 },
  { prefix: '169.254.', mask: 16 },
  { prefix: '100.64.', mask: 10 }, // CGNAT (RFC 6598)
  { prefix: '0.', mask: 8 },
]

// ── Helpers ────────────────────────────────────────────────────────────────

function isPrivateIp(ip: string): boolean {
  // IPv6 loopback
  if (ip === '::1' || ip === '::' || ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) {
    return true
  }
  // IPv4
  if (ip.startsWith('10.')) return true
  if (ip.startsWith('127.')) return true
  if (ip.startsWith('192.168.')) return true
  if (ip.startsWith('169.254.')) return true
  if (ip.startsWith('0.')) return true
  // 172.16-31.x.x
  if (ip.startsWith('172.')) {
    const second = parseInt(ip.split('.')[1], 10)
    if (second >= 16 && second <= 31) return true
  }
  // CGNAT 100.64.0.0/10
  if (ip.startsWith('100.')) {
    const second = parseInt(ip.split('.')[1], 10)
    if (second >= 64 && second <= 127) return true
  }
  return false
}

/**
 * Check if a URL is safe to fetch (not targeting private/internal addresses).
 * Resolves DNS and checks all resulting IPs. Fails closed on errors.
 */
export async function isUrlSafe(url: string): Promise<boolean> {
  try {
    const parsed = new URL(url)
    const hostname = parsed.hostname.toLowerCase()

    if (!hostname) return false
    if (BLOCKED_HOSTNAMES.has(hostname)) return false

    // Try DNS resolution
    try {
      const addresses = await dnsResolve(hostname)
      for (const addr of addresses) {
        if (isPrivateIp(addr)) return false
      }
    } catch {
      // DNS failed — fail closed
      return false
    }

    return true
  } catch {
    return false
  }
}

/** Synchronous version for quick hostname-only checks (no DNS). */
export function isUrlSafeSync(url: string): boolean {
  try {
    const parsed = new URL(url)
    const hostname = parsed.hostname.toLowerCase()
    if (!hostname) return false
    if (BLOCKED_HOSTNAMES.has(hostname)) return false
    // Check if hostname is literally an IP
    if (isPrivateIp(hostname)) return false
    return true
  } catch {
    return false
  }
}

// ── URL Safety Tool ────────────────────────────────────────────────────────

const urlSafetySchema = z.object({
  url: z.string().describe('URL to check for safety'),
})

export class UrlSafetyTool extends BaseTool<typeof urlSafetySchema> {
  readonly name = 'url_safety_check'
  readonly description = `Check if a URL is safe to fetch (not targeting private/internal addresses).
Used for SSRF protection. Returns whether the URL resolves to a public IP.`
  readonly inputSchema = urlSafetySchema
  readonly permission = 'default' as const
  readonly readonly = true

  async execute(
    input: z.infer<typeof urlSafetySchema>,
    _context: ToolExecutionContext,
  ): Promise<ToolResult> {
    const safe = await isUrlSafe(input.url)
    return this.ok(JSON.stringify({ url: input.url, safe }))
  }
}
