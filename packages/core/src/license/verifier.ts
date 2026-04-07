/**
 * RS256 JWT license verifier using Web Crypto API.
 *
 * REQ-DRM-01: JWT-based subscription verification
 * Source pattern: srcodes/picoclaw/pkg/auth/oauth.go:591-621 (parseJWTClaims)
 *
 * Extends the existing HS256 JWT module (packages/core/src/auth/jwt.ts)
 * with asymmetric RS256 verification for license tokens.
 * Uses Web Crypto (zero dependencies) — Bun supports this natively.
 *
 * R-05: No direct I/O — only crypto operations on provided inputs.
 */

import type {
  LicenseToken,
  LicenseVerifyResult,
  LicenseConfig,
} from './types.js'

// ── Constants ────────────────────────────────────────────────────────────────

const DEFAULT_ISSUER = 'qubit.sh'
const DEFAULT_AUDIENCE = 'qubit-cli'

// ── Base64-URL helpers ───────────────────────────────────────────────────────

function base64UrlDecode(s: string): Uint8Array {
  let padded = s.replace(/-/g, '+').replace(/_/g, '/')
  switch (padded.length % 4) {
    case 2: padded += '=='; break
    case 3: padded += '='; break
  }
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
}

function base64UrlDecodeString(s: string): string {
  return new TextDecoder().decode(base64UrlDecode(s))
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return copy.buffer
}

// ── Public key import ────────────────────────────────────────────────────────

let _cachedKey: CryptoKey | null = null
let _cachedKeyPem = ''

async function importPublicKey(pem: string): Promise<CryptoKey> {
  if (_cachedKey && _cachedKeyPem === pem) return _cachedKey

  const pemBody = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\s/g, '')

  const der = Uint8Array.from(atob(pemBody), (c) => c.charCodeAt(0))

  const key = await crypto.subtle.importKey(
    'spki',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  )

  _cachedKey = key
  _cachedKeyPem = pem
  return key
}

// ── JWT Parsing ──────────────────────────────────────────────────────────────

function parseHeader(token: string): { alg: string; typ?: string } {
  const dot = token.indexOf('.')
  if (dot === -1) throw new Error('Invalid JWT: no header')
  return JSON.parse(base64UrlDecodeString(token.slice(0, dot)))
}

function parseClaims(token: string): LicenseToken {
  const parts = token.split('.')
  if (parts.length !== 3) throw new Error('Invalid JWT: expected 3 segments')
  return JSON.parse(base64UrlDecodeString(parts[1]!))
}

// ── Verification ─────────────────────────────────────────────────────────────

/**
 * Verify an RS256-signed license JWT.
 *
 * 1. Validates JWT structure (3 segments, RS256 alg header)
 * 2. Verifies RSA-PKCS1-v1_5 signature via Web Crypto
 * 3. Checks expiry, issuer, audience claims
 *
 * Never logs the token value — only status.
 */
export async function verifyLicenseToken(
  jwt: string,
  config: LicenseConfig,
): Promise<LicenseVerifyResult> {
  try {
    // Structure check
    const parts = jwt.split('.')
    if (parts.length !== 3) {
      return { valid: false, status: 'unknown', error: 'Invalid JWT structure' }
    }

    // Algorithm check
    const header = parseHeader(jwt)
    if (header.alg !== 'RS256') {
      return { valid: false, status: 'unknown', error: `Unsupported algorithm: ${header.alg}` }
    }

    // Import public key and verify signature
    const key = await importPublicKey(config.publicKey)
    const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    const signature = toArrayBuffer(base64UrlDecode(parts[2]!))

    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      signature,
      signedData,
    )

    if (!valid) {
      return { valid: false, status: 'unknown', error: 'Invalid signature' }
    }

    // Parse claims
    const token = parseClaims(jwt)

    // Issuer check
    const expectedIssuer = config.issuer ?? DEFAULT_ISSUER
    if (token.iss !== expectedIssuer) {
      return { valid: false, status: 'unknown', error: `Unexpected issuer: ${token.iss}` }
    }

    // Audience check
    const expectedAudience = config.audience ?? DEFAULT_AUDIENCE
    if (token.aud !== expectedAudience) {
      return { valid: false, status: 'unknown', error: `Unexpected audience: ${token.aud}` }
    }

    // Expiry check
    const nowSec = Math.floor(Date.now() / 1000)
    if (token.exp < nowSec) {
      return { valid: false, status: 'expired', token, error: 'Token expired' }
    }

    return { valid: true, status: 'active', token }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { valid: false, status: 'unknown', error: msg }
  }
}

/**
 * Parse license claims without verification (for cache reads).
 * WARNING: Only use on tokens that were previously verified.
 */
export function parseLicenseClaims(jwt: string): LicenseToken | null {
  try {
    return parseClaims(jwt)
  } catch {
    return null
  }
}

/**
 * Reset the cached public key (for tests).
 */
export function resetKeyCache(): void {
  _cachedKey = null
  _cachedKeyPem = ''
}
