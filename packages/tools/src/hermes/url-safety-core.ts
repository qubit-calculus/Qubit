/**
 * URL Safety — SSRF protection for all URL-fetching tools.
 *
 * Ported from srcodes/hermes-agent/tools/url_safety.py.
 * Blocks private/internal IPs, CGNAT, link-local, metadata endpoints.
 */

import { resolve as dnsResolve } from 'node:dns/promises'

const BLOCKED_HOSTNAMES = new Set([
  'metadata.google.internal',
  'metadata.goog',
])

function isPrivateIp(ip: string): boolean {
  if (ip === '::1' || ip === '::' || ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) {
    return true
  }
  if (ip.startsWith('10.') || ip.startsWith('127.') || ip.startsWith('192.168.') ||
      ip.startsWith('169.254.') || ip.startsWith('0.')) {
    return true
  }
  if (ip.startsWith('172.')) {
    const second = parseInt(ip.split('.')[1], 10)
    if (second >= 16 && second <= 31) return true
  }
  if (ip.startsWith('100.')) {
    const second = parseInt(ip.split('.')[1], 10)
    if (second >= 64 && second <= 127) return true
  }
  return false
}

/** Check if a URL is safe to fetch (not targeting private/internal addresses). */
export async function isUrlSafe(url: string): Promise<boolean> {
  try {
    const parsed = new URL(url)
    const hostname = parsed.hostname.toLowerCase()
    if (!hostname || BLOCKED_HOSTNAMES.has(hostname)) return false
    try {
      const addresses = await dnsResolve(hostname)
      for (const addr of addresses) {
        if (isPrivateIp(addr)) return false
      }
    } catch {
      return false // DNS failed — fail closed
    }
    return true
  } catch {
    return false
  }
}

/** Synchronous hostname-only check (no DNS resolution). */
export function isUrlSafeSync(url: string): boolean {
  try {
    const parsed = new URL(url)
    const hostname = parsed.hostname.toLowerCase()
    if (!hostname || BLOCKED_HOSTNAMES.has(hostname)) return false
    if (isPrivateIp(hostname)) return false
    return true
  } catch {
    return false
  }
}
