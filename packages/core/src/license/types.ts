/**
 * License types for Qubit DRM system.
 *
 * REQ-DRM-01: JWT-based subscription verification
 * REQ-DRM-03: Graceful degradation tiers
 *
 * Source pattern: srcodes/picoclaw/pkg/auth/store.go (AuthCredential lifecycle)
 */

// ── License tiers ────────────────────────────────────────────────────────────

export type LicenseTier = 'free' | 'pro' | 'team' | 'enterprise'

export type LicenseAudience = 'qubit-cli' | 'qubit-gateway' | 'qubit-launcher'
export type UpdateChannel = 'stable' | 'beta' | 'dev'

// ── License status lifecycle ─────────────────────────────────────────────────

export type LicenseStatus =
  | 'active'      // Valid and current
  | 'trial'       // Trial period (limited features)
  | 'expired'     // Past expiry, within grace period
  | 'suspended'   // Payment failed, account suspended
  | 'revoked'     // Explicitly revoked by admin
  | 'unknown'     // Cannot determine (offline + no cache)

// ── JWT license claims ───────────────────────────────────────────────────────

export interface LicenseToken {
  /** Standard JWT subject — user/org ID */
  sub: string
  /** Issuer (must be "qubit.sh") */
  iss: string
  /** Audience for the entitled product surface */
  aud: LicenseAudience | string
  /** Issued-at (epoch seconds) */
  iat: number
  /** Expiration (epoch seconds) */
  exp: number
  /** JWT ID for revocation tracking */
  jti?: string

  // ── Qubit claims ──────────────────────────────────────────────────
  /** Subscription tier */
  tier: LicenseTier
  /** Billing provider: "stripe" | "lemonsqueezy" */
  billing_provider?: string
  /** Subscription ID for billing reconciliation */
  subscription_id?: string
  /** Seat count (team/enterprise) */
  seats?: number
  /** Feature flags enabled for this license */
  features?: string[]
  /** Organization name (team/enterprise) */
  org_name?: string
  /** Product surfaces covered by this entitlement */
  products?: string[]
  /** Allowed release channels for this entitlement */
  channel_access?: UpdateChannel[]
  /** Explicit offline grace cutoff (epoch seconds) */
  grace_until?: number
  /** Optional device cap */
  device_limit?: number
  /** Optional bound device identifier */
  device_id?: string
  /** Entitlement schema version */
  entitlement_version?: number
}

// ── Verification result ──────────────────────────────────────────────────────

export interface LicenseVerifyResult {
  valid: boolean
  status: LicenseStatus
  token?: LicenseToken
  error?: string
}

// ── Cache entry ──────────────────────────────────────────────────────────────

export interface LicenseCacheEntry {
  /** The raw JWT string */
  jwt: string
  /** Decoded token claims (cached to avoid re-parsing) */
  token: LicenseToken
  /** When this cache entry was written (epoch ms) */
  cachedAt: number
  /** Last successful online verification (epoch ms) */
  lastVerifiedAt: number
}

// ── Degradation mode ─────────────────────────────────────────────────────────

export type DegradationMode =
  | 'full'        // All features available
  | 'read-only'   // Can read files/context, no writes/tool calls
  | 'blocked'     // Cannot proceed at all (revoked/no license)

// ── Configuration ────────────────────────────────────────────────────────────

export interface LicenseConfig {
  /** RS256 public key (PEM format) for verifying license JWTs */
  publicKey: string
  /** Expected issuer claim (default: "qubit.sh") */
  issuer?: string
  /** Expected audience claim (default: "qubit-cli") */
  audience?: LicenseAudience | string
  /** Cache TTL in milliseconds (default: 24 hours) */
  cacheTtlMs?: number
  /** Offline grace period in milliseconds (default: 72 hours) */
  offlineGraceMs?: number
  /** License verification endpoint URL */
  verifyUrl?: string
}
