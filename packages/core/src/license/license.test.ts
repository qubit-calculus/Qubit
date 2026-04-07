/**
 * Tests for license module (DRM & Licensing — Phase 16 / M3/S1).
 *
 * Covers:
 * - REQ-DRM-01: JWT RS256 verification
 * - REQ-DRM-02: Cache TTL + offline grace period
 * - REQ-DRM-03: Graceful degradation (active → read-only → blocked)
 */
import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import {
  verifyLicenseToken,
  parseLicenseClaims,
  resetKeyCache,
  LicenseCache,
  LicenseGate,
} from './index.js'
import type {
  LicenseToken,
  LicenseConfig,
  LicenseCacheEntry,
} from './types.js'

// ── RSA Key Pair (generated for tests only) ──────────────────────────────────

// We generate a real RSA key pair using Web Crypto for test signing
let testPrivateKey: CryptoKey
let testPublicKey: CryptoKey
let testPublicKeyPem: string

async function generateTestKeyPair() {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([0x01, 0x00, 0x01]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  )
  testPrivateKey = keyPair.privateKey
  testPublicKey = keyPair.publicKey

  // Export public key as PEM
  const exported = await crypto.subtle.exportKey('spki', testPublicKey)
  const b64 = btoa(String.fromCharCode(...new Uint8Array(exported)))
  const lines = b64.match(/.{1,64}/g) ?? []
  testPublicKeyPem = `-----BEGIN PUBLIC KEY-----\n${lines.join('\n')}\n-----END PUBLIC KEY-----`
}

// ── Test JWT helpers ─────────────────────────────────────────────────────────

function base64UrlEncode(data: Uint8Array): string {
  const b64 = btoa(String.fromCharCode(...data))
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function signTestJwt(claims: LicenseToken): Promise<string> {
  const header = { alg: 'RS256', typ: 'JWT' }
  const headerB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(header)))
  const payloadB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(claims)))

  const data = new TextEncoder().encode(`${headerB64}.${payloadB64}`)
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', testPrivateKey, data)
  const sigB64 = base64UrlEncode(new Uint8Array(sig))

  return `${headerB64}.${payloadB64}.${sigB64}`
}

function makeTestClaims(overrides?: Partial<LicenseToken>): LicenseToken {
  const now = Math.floor(Date.now() / 1000)
  return {
    sub: 'user-123',
    iss: 'qubit.sh',
    aud: 'qubit-cli',
    iat: now - 60,
    exp: now + 3600,
    tier: 'pro',
    billing_provider: 'stripe',
    subscription_id: 'sub_abc123',
    features: ['ensemble', 'cron', 'mcp'],
    ...overrides,
  }
}

function testConfig(overrides?: Partial<LicenseConfig>): LicenseConfig {
  return {
    publicKey: testPublicKeyPem,
    issuer: 'qubit.sh',
    audience: 'qubit-cli',
    ...overrides,
  }
}

// ── Setup ────────────────────────────────────────────────────────────────────

let tmpDir: string

beforeEach(async () => {
  if (!testPublicKeyPem) await generateTestKeyPair()
  resetKeyCache()
  tmpDir = mkdtempSync(join(tmpdir(), 'qubit-license-test-'))
})

afterEach(() => {
  try { rmSync(tmpDir, { recursive: true, force: true }) } catch { /* ignore */ }
  delete process.env.QUBIT_LICENSE_KEY
  delete process.env.QUBIT_LICENSE_MODE
  delete process.env.QUBIT_LICENSE_TIER
  delete process.env.QUBIT_HOME
})

// ═══════════════════════════════════════════════════════════════════════════
// RS256 VERIFIER (REQ-DRM-01)
// ═══════════════════════════════════════════════════════════════════════════

describe('verifyLicenseToken', () => {
  test('accepts valid RS256 JWT', async () => {
    const claims = makeTestClaims()
    const jwt = await signTestJwt(claims)
    const result = await verifyLicenseToken(jwt, testConfig())

    expect(result.valid).toBe(true)
    expect(result.status).toBe('active')
    expect(result.token?.sub).toBe('user-123')
    expect(result.token?.tier).toBe('pro')
  })

  test('rejects expired JWT', async () => {
    const claims = makeTestClaims({ exp: Math.floor(Date.now() / 1000) - 10 })
    const jwt = await signTestJwt(claims)
    const result = await verifyLicenseToken(jwt, testConfig())

    expect(result.valid).toBe(false)
    expect(result.status).toBe('expired')
    expect(result.error).toContain('expired')
  })

  test('rejects wrong issuer', async () => {
    const claims = makeTestClaims({ iss: 'evil.com' })
    const jwt = await signTestJwt(claims)
    const result = await verifyLicenseToken(jwt, testConfig())

    expect(result.valid).toBe(false)
    expect(result.error).toContain('issuer')
  })

  test('rejects wrong audience', async () => {
    const claims = makeTestClaims({ aud: 'wrong-audience' })
    const jwt = await signTestJwt(claims)
    const result = await verifyLicenseToken(jwt, testConfig())

    expect(result.valid).toBe(false)
    expect(result.error).toContain('audience')
  })

  test('rejects tampered payload', async () => {
    const jwt = await signTestJwt(makeTestClaims())
    const parts = jwt.split('.')
    // Tamper with payload
    const tamperedPayload = base64UrlEncode(
      new TextEncoder().encode(JSON.stringify({ ...makeTestClaims(), tier: 'enterprise' })),
    )
    const tampered = `${parts[0]}.${tamperedPayload}.${parts[2]}`
    const result = await verifyLicenseToken(tampered, testConfig())

    expect(result.valid).toBe(false)
    expect(result.error).toContain('signature')
  })

  test('rejects non-RS256 algorithm', async () => {
    // Manually craft an HS256 header JWT
    const header = base64UrlEncode(
      new TextEncoder().encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })),
    )
    const payload = base64UrlEncode(
      new TextEncoder().encode(JSON.stringify(makeTestClaims())),
    )
    const fakeJwt = `${header}.${payload}.fakesig`
    const result = await verifyLicenseToken(fakeJwt, testConfig())

    expect(result.valid).toBe(false)
    expect(result.error).toContain('Unsupported algorithm')
  })

  test('rejects garbage input', async () => {
    const result = await verifyLicenseToken('not-a-jwt', testConfig())
    expect(result.valid).toBe(false)
    expect(result.status).toBe('unknown')
  })

  test('rejects empty string', async () => {
    const result = await verifyLicenseToken('', testConfig())
    expect(result.valid).toBe(false)
  })

  test('preserves custom claims (features, billing_provider)', async () => {
    const claims = makeTestClaims({
      features: ['ensemble', 'cron', 'mcp', 'wasm-sandbox'],
      billing_provider: 'lemonsqueezy',
      seats: 10,
      org_name: 'Acme Corp',
    })
    const jwt = await signTestJwt(claims)
    const result = await verifyLicenseToken(jwt, testConfig())

    expect(result.valid).toBe(true)
    expect(result.token?.features).toEqual(['ensemble', 'cron', 'mcp', 'wasm-sandbox'])
    expect(result.token?.billing_provider).toBe('lemonsqueezy')
    expect(result.token?.seats).toBe(10)
    expect(result.token?.org_name).toBe('Acme Corp')
  })
})

describe('parseLicenseClaims', () => {
  test('parses claims without verification', async () => {
    const jwt = await signTestJwt(makeTestClaims({ tier: 'enterprise' }))
    const token = parseLicenseClaims(jwt)

    expect(token).not.toBeNull()
    expect(token?.tier).toBe('enterprise')
    expect(token?.sub).toBe('user-123')
  })

  test('returns null for garbage', () => {
    expect(parseLicenseClaims('xxx')).toBeNull()
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// LICENSE CACHE (REQ-DRM-02)
// ═══════════════════════════════════════════════════════════════════════════

describe('LicenseCache', () => {
  test('save + load roundtrip', async () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath })

    const token = makeTestClaims()
    const jwt = await signTestJwt(token)

    cache.save(jwt, token)
    const loaded = cache.load()

    expect(loaded).not.toBeNull()
    expect(loaded?.token.sub).toBe('user-123')
    expect(loaded?.token.tier).toBe('pro')
    expect(loaded?.jwt).toBe(jwt)
  })

  test('sets 0600 permissions on cache file', async () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath })

    cache.save(await signTestJwt(makeTestClaims()), makeTestClaims())
    const stats = statSync(cachePath)
    const mode = stats.mode & 0o777
    expect(mode).toBe(0o600)
  })

  test('isStale returns true after TTL', () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath, cacheTtlMs: 1 }) // 1ms TTL

    const entry: LicenseCacheEntry = {
      jwt: 'test',
      token: makeTestClaims(),
      cachedAt: Date.now() - 1000,
      lastVerifiedAt: Date.now() - 1000, // 1 second ago > 1ms TTL
    }
    writeFileSync(cachePath, JSON.stringify(entry), { mode: 0o600 })

    expect(cache.isStale()).toBe(true)
  })

  test('isStale returns false before TTL', () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath, cacheTtlMs: 100_000 })

    const entry: LicenseCacheEntry = {
      jwt: 'test',
      token: makeTestClaims(),
      cachedAt: Date.now(),
      lastVerifiedAt: Date.now(),
    }
    writeFileSync(cachePath, JSON.stringify(entry), { mode: 0o600 })

    expect(cache.isStale()).toBe(false)
  })

  test('isGraceExpired returns true when past grace period', () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath, offlineGraceMs: 1 })

    const entry: LicenseCacheEntry = {
      jwt: 'test',
      token: makeTestClaims(),
      cachedAt: Date.now() - 1000,
      lastVerifiedAt: Date.now() - 1000,
    }
    writeFileSync(cachePath, JSON.stringify(entry), { mode: 0o600 })

    expect(cache.isGraceExpired()).toBe(true)
  })

  test('isTokenExpired checks JWT exp claim', () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath })

    const expiredToken = makeTestClaims({ exp: Math.floor(Date.now() / 1000) - 3600 })
    const entry: LicenseCacheEntry = {
      jwt: 'test',
      token: expiredToken,
      cachedAt: Date.now(),
      lastVerifiedAt: Date.now(),
    }
    writeFileSync(cachePath, JSON.stringify(entry), { mode: 0o600 })

    expect(cache.isTokenExpired()).toBe(true)
  })

  test('touch updates lastVerifiedAt', () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath })

    const oldTime = Date.now() - 60_000
    const entry: LicenseCacheEntry = {
      jwt: 'test',
      token: makeTestClaims(),
      cachedAt: oldTime,
      lastVerifiedAt: oldTime,
    }
    writeFileSync(cachePath, JSON.stringify(entry), { mode: 0o600 })

    cache.touch()
    const updated = JSON.parse(readFileSync(cachePath, 'utf-8')) as LicenseCacheEntry
    expect(updated.lastVerifiedAt).toBeGreaterThan(oldTime)
  })

  test('clear empties the cache', () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath })

    cache.save('jwt', makeTestClaims())
    cache.clear()

    expect(cache.getToken()).toBeNull()
  })

  test('returns null when cache file missing', () => {
    const cache = new LicenseCache({ cachePath: join(tmpDir, 'nonexistent.json') })
    expect(cache.load()).toBeNull()
    expect(cache.isStale()).toBe(true)
  })

  test('creates parent directories', () => {
    const deepPath = join(tmpDir, 'a', 'b', 'c', 'license.json')
    const cache = new LicenseCache({ cachePath: deepPath })

    cache.save('jwt', makeTestClaims())
    expect(existsSync(deepPath)).toBe(true)
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// LICENSE GATE (REQ-DRM-02, REQ-DRM-03)
// ═══════════════════════════════════════════════════════════════════════════

describe('LicenseGate', () => {
  test('returns free tier when no license configured', async () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath })
    const gate = new LicenseGate(testConfig(), cache)

    const state = await gate.enforce()

    expect(state.tier).toBe('free')
    expect(state.status).toBe('active')
    expect(state.mode).toBe('full')
  })

  test('validates QUBIT_LICENSE_KEY env var', async () => {
    const claims = makeTestClaims()
    const jwt = await signTestJwt(claims)
    process.env.QUBIT_LICENSE_KEY = jwt

    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath })
    const gate = new LicenseGate(testConfig(), cache)

    const state = await gate.enforce()

    expect(state.status).toBe('active')
    expect(state.tier).toBe('pro')
    expect(state.mode).toBe('full')
    expect(state.token?.sub).toBe('user-123')
  })

  test('uses fresh cache without network call', async () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath, cacheTtlMs: 100_000 })

    const token = makeTestClaims()
    cache.save(await signTestJwt(token), token)

    const gate = new LicenseGate(testConfig(), cache)
    let fetchCalled = false
    const state = await gate.enforce(async () => {
      fetchCalled = true
      return null
    })

    expect(fetchCalled).toBe(false)
    expect(state.status).toBe('active')
    expect(state.tier).toBe('pro')
  })

  test('fetches online when cache is stale', async () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath, cacheTtlMs: 1 })

    const oldToken = makeTestClaims()
    const entry: LicenseCacheEntry = {
      jwt: 'old',
      token: oldToken,
      cachedAt: Date.now() - 10_000,
      lastVerifiedAt: Date.now() - 10_000,
    }
    writeFileSync(cachePath, JSON.stringify(entry), { mode: 0o600 })

    const freshClaims = makeTestClaims({ tier: 'enterprise' })
    const freshJwt = await signTestJwt(freshClaims)

    const gate = new LicenseGate(testConfig(), cache)
    const state = await gate.enforce(async () => freshJwt)

    expect(state.tier).toBe('enterprise')
    expect(state.status).toBe('active')
  })

  test('offline + within grace period uses cached license', async () => {
    const cachePath = join(tmpDir, 'license.json')
    // Stale cache (1ms TTL) but long grace (10min)
    const cache = new LicenseCache({
      cachePath,
      cacheTtlMs: 1,
      offlineGraceMs: 600_000,
    })

    const token = makeTestClaims()
    const entry: LicenseCacheEntry = {
      jwt: await signTestJwt(token),
      token,
      cachedAt: Date.now() - 5000,
      lastVerifiedAt: Date.now() - 5000,
    }
    writeFileSync(cachePath, JSON.stringify(entry), { mode: 0o600 })

    const gate = new LicenseGate(testConfig(), cache)
    // fetchLicense throws to simulate network error
    const state = await gate.enforce(async () => { throw new Error('offline') })

    expect(state.status).toBe('active')
    expect(state.mode).toBe('full')
  })

  test('expired token + within grace → read-only', async () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({
      cachePath,
      cacheTtlMs: 1,
      offlineGraceMs: 600_000,
    })

    const expiredToken = makeTestClaims({ exp: Math.floor(Date.now() / 1000) - 10 })
    const entry: LicenseCacheEntry = {
      jwt: 'expired-jwt',
      token: expiredToken,
      cachedAt: Date.now() - 5000,
      lastVerifiedAt: Date.now() - 5000,
    }
    writeFileSync(cachePath, JSON.stringify(entry), { mode: 0o600 })

    const gate = new LicenseGate(testConfig(), cache)
    const state = await gate.enforce(async () => { throw new Error('offline') })

    expect(state.status).toBe('expired')
    expect(state.mode).toBe('read-only')
  })

  test('grace expired → read-only with renewal message', async () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({
      cachePath,
      cacheTtlMs: 1,
      offlineGraceMs: 1,
    })

    const token = makeTestClaims()
    const entry: LicenseCacheEntry = {
      jwt: 'old-jwt',
      token,
      cachedAt: Date.now() - 10_000,
      lastVerifiedAt: Date.now() - 10_000,
    }
    writeFileSync(cachePath, JSON.stringify(entry), { mode: 0o600 })

    const gate = new LicenseGate(testConfig(), cache)
    const state = await gate.enforce()

    expect(state.status).toBe('expired')
    expect(state.mode).toBe('read-only')
    expect(state.message).toContain('verification required')
  })

  test('canWrite() reflects degradation mode', async () => {
    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath })
    const gate = new LicenseGate(testConfig(), cache)

    // Free tier → full access
    await gate.enforce()
    expect(gate.canWrite()).toBe(true)
  })

  test('hasFeature() checks feature flags', async () => {
    const claims = makeTestClaims({ features: ['ensemble', 'cron'] })
    const jwt = await signTestJwt(claims)
    process.env.QUBIT_LICENSE_KEY = jwt

    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath })
    const gate = new LicenseGate(testConfig(), cache)

    await gate.enforce()

    expect(gate.hasFeature('ensemble')).toBe(true)
    expect(gate.hasFeature('cron')).toBe(true)
    expect(gate.hasFeature('nonexistent')).toBe(false)
  })

  test('logout clears cache and state', async () => {
    const claims = makeTestClaims()
    const jwt = await signTestJwt(claims)
    process.env.QUBIT_LICENSE_KEY = jwt

    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath })
    const gate = new LicenseGate(testConfig(), cache)

    await gate.enforce()
    expect(gate.getState().tier).toBe('pro')

    gate.logout()
    expect(gate.getState().status).toBe('unknown')
    expect(cache.getToken()).toBeNull()
  })

  test('caches license after QUBIT_LICENSE_KEY verification', async () => {
    const claims = makeTestClaims()
    const jwt = await signTestJwt(claims)
    process.env.QUBIT_LICENSE_KEY = jwt

    const cachePath = join(tmpDir, 'license.json')
    const cache = new LicenseCache({ cachePath })
    const gate = new LicenseGate(testConfig(), cache)

    await gate.enforce()

    // Cache should now have the token
    const cached = cache.load()
    expect(cached).not.toBeNull()
    expect(cached?.token.sub).toBe('user-123')
  })
})
