/**
 * Auth type definitions for JWT handling.
 * Transcribed from: srcodes/picoclaw/pkg/auth/store.go (lines 13-22)
 * and srcodes/picoclaw/pkg/auth/oauth.go (lines 23-31)
 */

export interface TokenPayload {
  /** Subject (user ID) */
  sub: string
  /** Issuer */
  iss?: string
  /** Audience */
  aud?: string
  /** Issued-at timestamp (seconds since epoch) */
  iat?: number
  /** Expiration timestamp (seconds since epoch) */
  exp?: number
  /** Additional claims */
  [key: string]: unknown
}

export interface AuthConfig {
  /** Secret key for HMAC signing/verification */
  secret: string
  /** Token issuer string */
  issuer?: string
  /** Token audience string */
  audience?: string
  /** Token lifetime in seconds (default: 3600) */
  expiresInSeconds?: number
}

export interface RefreshConfig {
  /** How many seconds before expiry to allow refresh (default: 300) */
  refreshWindowSeconds?: number
  /** New lifetime in seconds for refreshed token (default: same as original) */
  newExpiresInSeconds?: number
}

export interface AuthCredential {
  accessToken: string
  refreshToken?: string
  accountId?: string
  expiresAt?: Date
  provider: string
  authMethod: string
  email?: string
  projectId?: string
}
