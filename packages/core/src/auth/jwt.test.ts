import { describe, it, expect } from 'bun:test'
import { generateToken, verifyToken, refreshToken, parseJWTClaims } from './jwt.js'
import type { AuthConfig, TokenPayload } from './types.js'

const TEST_SECRET = 'test-secret-key-at-least-32-chars!'

const baseConfig: AuthConfig = {
  secret: TEST_SECRET,
  issuer: 'qubit-test',
  audience: 'qubit-app',
  expiresInSeconds: 3600,
}

describe('parseJWTClaims', () => {
  it('decodes payload from a JWT string', () => {
    const token = generateToken({ sub: 'user-1' }, baseConfig)
    const claims = parseJWTClaims(token)
    expect(claims.sub).toBe('user-1')
    expect(claims.iss).toBe('qubit-test')
  })

  it('throws for non-JWT strings', () => {
    expect(() => parseJWTClaims('not-a-jwt')).toThrow('not a JWT')
  })

  it('handles base64url padding correctly', () => {
    // Generate a token with a payload that produces different padding lengths
    const token = generateToken({ sub: 'x' }, baseConfig)
    const claims = parseJWTClaims(token)
    expect(claims.sub).toBe('x')
  })
})

describe('generateToken', () => {
  it('produces a 3-part JWT string', () => {
    const token = generateToken({ sub: 'user-1' }, baseConfig)
    const parts = token.split('.')
    expect(parts.length).toBe(3)
  })

  it('embeds iat and exp in payload', () => {
    const before = Math.floor(Date.now() / 1000)
    const token = generateToken({ sub: 'user-1' }, baseConfig)
    const claims = parseJWTClaims(token)
    expect(claims.iat).toBeGreaterThanOrEqual(before)
    expect(claims.exp).toBe(claims.iat! + 3600)
  })

  it('preserves custom claims', () => {
    const token = generateToken({ sub: 'u1', role: 'admin', orgId: 42 }, baseConfig)
    const claims = parseJWTClaims(token)
    expect(claims.role).toBe('admin')
    expect(claims.orgId).toBe(42)
  })
})

describe('verifyToken', () => {
  it('returns claims for a valid token', () => {
    const token = generateToken({ sub: 'user-1' }, baseConfig)
    const claims = verifyToken(token, baseConfig)
    expect(claims).not.toBeNull()
    expect(claims!.sub).toBe('user-1')
  })

  it('returns null for tampered payload', () => {
    const token = generateToken({ sub: 'user-1' }, baseConfig)
    const parts = token.split('.')
    // Tamper with payload
    const tampered = [parts[0], 'eyJzdWIiOiJoYWNrZXIifQ', parts[2]].join('.')
    expect(verifyToken(tampered, baseConfig)).toBeNull()
  })

  it('returns null for wrong secret', () => {
    const token = generateToken({ sub: 'user-1' }, baseConfig)
    const wrongConfig = { ...baseConfig, secret: 'wrong-secret' }
    expect(verifyToken(token, wrongConfig)).toBeNull()
  })

  it('returns null for expired token', () => {
    const pastConfig = { ...baseConfig, expiresInSeconds: -10 }
    const token = generateToken({ sub: 'user-1' }, pastConfig)
    expect(verifyToken(token, baseConfig)).toBeNull()
  })

  it('returns null for wrong issuer', () => {
    const token = generateToken({ sub: 'user-1' }, baseConfig)
    const issConfig = { ...baseConfig, issuer: 'other-issuer' }
    expect(verifyToken(token, issConfig)).toBeNull()
  })

  it('returns null for malformed token', () => {
    expect(verifyToken('not.a.jwt-but-three-parts', baseConfig)).toBeNull()
    expect(verifyToken('single-segment', baseConfig)).toBeNull()
  })
})

describe('refreshToken', () => {
  it('returns a new token when within the refresh window', () => {
    // Create a token that expires in 60 seconds (within default 300s window)
    const shortConfig = { ...baseConfig, expiresInSeconds: 60 }
    const token = generateToken({ sub: 'user-1' }, shortConfig)
    const newToken = refreshToken(token, shortConfig)
    expect(newToken).not.toBeNull()
    const newClaims = parseJWTClaims(newToken!)
    // New token should have fresh exp
    expect(newClaims.exp).toBeGreaterThan(parseJWTClaims(token).exp!)
  })

  it('returns null when token is far from expiry', () => {
    // Token expires in 3600s, default refresh window is 300s -> too early
    const token = generateToken({ sub: 'user-1' }, baseConfig)
    expect(refreshToken(token, baseConfig)).toBeNull()
  })

  it('returns null for invalid tokens', () => {
    expect(refreshToken('invalid.token.here', baseConfig)).toBeNull()
  })

  it('respects custom refresh window', () => {
    // Token expires in 3600s, set refresh window to 4000s -> should refresh
    const token = generateToken({ sub: 'user-1' }, baseConfig)
    const result = refreshToken(token, baseConfig, { refreshWindowSeconds: 4000 })
    expect(result).not.toBeNull()
  })
})
