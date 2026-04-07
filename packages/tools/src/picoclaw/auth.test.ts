import { describe, test, expect } from 'bun:test'
import {
  generatePKCE,
  generateState,
  buildAuthorizeUrl,
  isExpired,
  needsRefresh,
  type OAuthProviderConfig,
  type AuthCredential,
} from './auth'

describe('generatePKCE', () => {
  test('generates verifier and challenge', () => {
    const pkce = generatePKCE()
    expect(pkce.codeVerifier).toHaveLength(128) // 64 bytes hex
    expect(pkce.codeChallenge.length).toBeGreaterThan(0)
    // Challenge should be base64url (no =, +, /)
    expect(pkce.codeChallenge).not.toContain('+')
    expect(pkce.codeChallenge).not.toContain('/')
  })

  test('generates unique values each call', () => {
    const a = generatePKCE()
    const b = generatePKCE()
    expect(a.codeVerifier).not.toBe(b.codeVerifier)
  })
})

describe('generateState', () => {
  test('generates 64-char hex string', () => {
    const state = generateState()
    expect(state).toHaveLength(64) // 32 bytes hex
    expect(/^[0-9a-f]+$/.test(state)).toBe(true)
  })
})

describe('buildAuthorizeUrl', () => {
  const config: OAuthProviderConfig = {
    issuer: 'https://auth.example.com',
    clientId: 'test-client',
    tokenUrl: 'https://auth.example.com/token',
    authorizeUrl: 'https://auth.example.com/authorize',
    scopes: ['openid', 'profile'],
    localPort: 8080,
  }

  test('builds correct URL with PKCE params', () => {
    const pkce = generatePKCE()
    const state = generateState()
    const url = buildAuthorizeUrl(config, pkce, state, 'http://localhost:8080/callback')

    expect(url).toContain('response_type=code')
    expect(url).toContain('client_id=test-client')
    expect(url).toContain('code_challenge_method=S256')
    expect(url).toContain(`code_challenge=${encodeURIComponent(pkce.codeChallenge)}`)
    expect(url).toContain(`state=${state}`)
    expect(url).toContain('scope=openid+profile')
  })
})

describe('isExpired', () => {
  test('not expired when no expiresAt', () => {
    const cred: AuthCredential = {
      accessToken: 'tok',
      provider: 'test',
      authMethod: 'pkce',
    }
    expect(isExpired(cred)).toBe(false)
  })

  test('expired when past expiresAt', () => {
    const cred: AuthCredential = {
      accessToken: 'tok',
      provider: 'test',
      authMethod: 'pkce',
      expiresAt: Date.now() - 1000,
    }
    expect(isExpired(cred)).toBe(true)
  })

  test('not expired when before expiresAt', () => {
    const cred: AuthCredential = {
      accessToken: 'tok',
      provider: 'test',
      authMethod: 'pkce',
      expiresAt: Date.now() + 60_000,
    }
    expect(isExpired(cred)).toBe(false)
  })
})

describe('needsRefresh', () => {
  test('needs refresh within 5-min buffer', () => {
    const cred: AuthCredential = {
      accessToken: 'tok',
      provider: 'test',
      authMethod: 'pkce',
      expiresAt: Date.now() + 2 * 60_000, // 2 min from now
    }
    expect(needsRefresh(cred)).toBe(true) // within 5-min buffer
  })

  test('does not need refresh when far from expiry', () => {
    const cred: AuthCredential = {
      accessToken: 'tok',
      provider: 'test',
      authMethod: 'pkce',
      expiresAt: Date.now() + 30 * 60_000, // 30 min from now
    }
    expect(needsRefresh(cred)).toBe(false)
  })
})
