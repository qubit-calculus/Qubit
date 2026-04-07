/**
 * JWT token generation, verification, and refresh.
 * Transcribed from: srcodes/picoclaw/pkg/auth/oauth.go (lines 591-621, parseJWTClaims + base64URLDecode)
 * and srcodes/picoclaw/pkg/auth/store.go (lines 28-40, IsExpired/NeedsRefresh)
 *
 * Uses native crypto.subtle HMAC-SHA256 instead of jose library (zero deps).
 * R-05: I/O-free -- no network calls, no filesystem access.
 */

import { createHmac } from 'node:crypto'
import type { AuthConfig, RefreshConfig, TokenPayload } from './types.js'

// ── Base64-URL helpers (mirrors picoclaw base64URLDecode) ──────────────

function base64UrlEncode(data: Uint8Array): string {
  const b64 = Buffer.from(data).toString('base64')
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlDecode(s: string): string {
  let padded = s.replace(/-/g, '+').replace(/_/g, '/')
  switch (padded.length % 4) {
    case 2: padded += '=='; break
    case 3: padded += '='; break
  }
  return Buffer.from(padded, 'base64').toString('utf-8')
}

// ── JWT Parsing (no verification) ──────────────────────────────────────

/**
 * Parse JWT claims without verification.
 * Mirrors picoclaw parseJWTClaims (oauth.go:591-616).
 */
export function parseJWTClaims(token: string): TokenPayload {
  const parts = token.split('.')
  if (parts.length < 2) {
    throw new Error('Token is not a JWT: insufficient segments')
  }
  const decoded = base64UrlDecode(parts[1]!)
  return JSON.parse(decoded) as TokenPayload
}

// ── HMAC-SHA256 signing ────────────────────────────────────────────────

function hmacSign(data: string, secret: string): string {
  const sig = createHmac('sha256', secret).update(data).digest()
  return base64UrlEncode(sig)
}

// ── Token Generation ───────────────────────────────────────────────────

/**
 * Generate a signed JWT (HS256).
 * Mirrors the token-creation path from picoclaw parseTokenResponse (oauth.go:520-556).
 */
export function generateToken(payload: TokenPayload, config: AuthConfig): string {
  const now = Math.floor(Date.now() / 1000)
  const expiresIn = config.expiresInSeconds ?? 3600

  const fullPayload: TokenPayload = {
    ...payload,
    iat: payload.iat ?? now,
    exp: payload.exp ?? now + expiresIn,
  }
  if (config.issuer) fullPayload.iss = config.issuer
  if (config.audience) fullPayload.aud = config.audience

  const header = { alg: 'HS256', typ: 'JWT' }
  const headerB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(header)))
  const payloadB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(fullPayload)))
  const signature = hmacSign(`${headerB64}.${payloadB64}`, config.secret)

  return `${headerB64}.${payloadB64}.${signature}`
}

// ── Token Verification ─────────────────────────────────────────────────

/**
 * Verify a JWT (HS256) and return decoded claims or null.
 * Mirrors picoclaw IsExpired logic (store.go:28-33).
 */
export function verifyToken(token: string, config: AuthConfig): TokenPayload | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null

  const expectedSig = hmacSign(`${parts[0]}.${parts[1]}`, config.secret)
  if (!timingSafeEqual(expectedSig, parts[2]!)) return null

  try {
    const claims = parseJWTClaims(token)
    if (claims.exp && claims.exp < Math.floor(Date.now() / 1000)) return null
    if (config.issuer && claims.iss !== config.issuer) return null
    if (config.audience && claims.aud !== config.audience) return null
    return claims
  } catch {
    return null
  }
}

// ── Token Refresh ──────────────────────────────────────────────────────

/**
 * Refresh a JWT by verifying and re-signing with extended expiry.
 * Mirrors picoclaw RefreshAccessToken (oauth.go:387-438) adapted for local HMAC.
 */
export function refreshToken(
  token: string,
  config: AuthConfig,
  refreshConfig?: RefreshConfig,
): string | null {
  const claims = verifyToken(token, config)
  if (!claims) return null

  const now = Math.floor(Date.now() / 1000)
  const windowSec = refreshConfig?.refreshWindowSeconds ?? 300
  const newExpiry = refreshConfig?.newExpiresInSeconds ?? config.expiresInSeconds ?? 3600

  // Only allow refresh within the refresh window (or if already expired within window)
  if (claims.exp && claims.exp - now > windowSec) return null

  const { iat: _iat, exp: _exp, ...rest } = claims
  return generateToken(
    { ...rest, sub: claims.sub } as TokenPayload,
    { ...config, expiresInSeconds: newExpiry },
  )
}

// ── Timing-safe comparison ─────────────────────────────────────────────

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let result = 0
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return result === 0
}
