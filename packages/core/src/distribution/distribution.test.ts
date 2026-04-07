/**
 * Tests for distribution module (Phase 17 / M3/S2).
 *
 * Covers:
 * - REQ-DIST-01: Build config validation (targets list)
 * - REQ-DIST-04: Homebrew formula update script
 * - REQ-DIST-05: OTA skip logic (--disable-ota, QUBIT_MANAGED, CI)
 */
import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { shouldSkipOta, checkForUpdate } from './index.js'
import type { OtaConfig } from './ota-check.js'
import { resetManifestKeyCache } from './manifest.js'

// ── Helpers ──────────────────────────────────────────────────────────────────

let tmpDir: string
const savedEnv: Record<string, string | undefined> = {}
const originalFetch = globalThis.fetch

const envKeys = [
  'QUBIT_DISABLE_OTA',
  'QUBIT_MANAGED',
  'QUBIT_DEV',
  'CI',
  'QUBIT_HOME',
]

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'qubit-dist-test-'))
  for (const key of envKeys) {
    savedEnv[key] = process.env[key]
    delete process.env[key]
  }
  globalThis.fetch = originalFetch
  resetManifestKeyCache()
})

afterEach(() => {
  try { rmSync(tmpDir, { recursive: true, force: true }) } catch { /* ignore */ }
  for (const key of envKeys) {
    if (savedEnv[key] !== undefined) {
      process.env[key] = savedEnv[key]
    } else {
      delete process.env[key]
    }
  }
  globalThis.fetch = originalFetch
  resetManifestKeyCache()
})

function toPem(label: string, bytes: ArrayBuffer): string {
  const base64 = Buffer.from(bytes).toString('base64')
  const wrapped = base64.match(/.{1,64}/g)?.join('\n') ?? base64
  return `-----BEGIN ${label}-----\n${wrapped}\n-----END ${label}-----`
}

function base64UrlEncode(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

function canonicalize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((entry) => canonicalize(entry)).join(',')}]`
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${canonicalize(entry)}`).join(',')}}`
  }

  return JSON.stringify(value)
}

async function createSignedManifestFixture(version: string) {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  )

  const publicKey = await crypto.subtle.exportKey('spki', keyPair.publicKey)
  const manifest = {
    manifest_version: 1,
    product: 'qubit' as const,
    channel: 'stable' as const,
    version,
    platform: 'linux',
    arch: 'x64',
    artifact_url: 'https://downloads.qubit.sh/qubit/linux-x64/qubit.tgz',
    artifact_sha256: 'abc123',
  }

  const payload = new TextEncoder().encode(canonicalize(manifest))
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keyPair.privateKey, payload)

  return {
    manifest: {
      ...manifest,
      signature: base64UrlEncode(new Uint8Array(signature)),
    },
    publicKeyPem: toPem('PUBLIC KEY', publicKey),
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// OTA SKIP LOGIC (REQ-DIST-05)
// ═══════════════════════════════════════════════════════════════════════════

describe('shouldSkipOta', () => {
  test('does not skip by default', () => {
    const result = shouldSkipOta()
    expect(result.skip).toBe(false)
  })

  test('skips when QUBIT_DISABLE_OTA=1', () => {
    process.env.QUBIT_DISABLE_OTA = '1'
    const result = shouldSkipOta()
    expect(result.skip).toBe(true)
    expect(result.reason).toContain('disabled')
  })

  test('skips when QUBIT_MANAGED is set (homebrew)', () => {
    process.env.QUBIT_MANAGED = 'homebrew'
    const result = shouldSkipOta()
    expect(result.skip).toBe(true)
    expect(result.reason).toContain('homebrew')
  })

  test('skips when QUBIT_MANAGED is set (apt)', () => {
    process.env.QUBIT_MANAGED = 'apt'
    const result = shouldSkipOta()
    expect(result.skip).toBe(true)
    expect(result.reason).toContain('apt')
  })

  test('skips in CI environments', () => {
    process.env.CI = 'true'
    const result = shouldSkipOta()
    expect(result.skip).toBe(true)
    expect(result.reason).toContain('CI')
  })

  test('skips in QUBIT_DEV mode', () => {
    process.env.QUBIT_DEV = '1'
    const result = shouldSkipOta()
    expect(result.skip).toBe(true)
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// OTA CHECK (REQ-DIST-05)
// ═══════════════════════════════════════════════════════════════════════════

describe('checkForUpdate', () => {
  const baseConfig: OtaConfig = {
    owner: 'qubit-ai',
    repo: 'qubit',
    currentVersion: '0.1.0',
    execPath: '/usr/local/bin/qubit',
    checkIntervalMs: 0, // Always check in tests
  }

  test('returns null when OTA is disabled', async () => {
    process.env.QUBIT_DISABLE_OTA = '1'
    const result = await checkForUpdate(baseConfig)
    expect(result).toBeNull()
  })

  test('returns null on network failure (never blocks)', async () => {
    process.env.QUBIT_HOME = tmpDir
    globalThis.fetch = async () => {
      throw new Error('offline')
    }
    const result = await checkForUpdate(baseConfig)
    expect(result).toBeNull()
  })

  test('returns null when managed by package manager', async () => {
    process.env.QUBIT_MANAGED = 'homebrew'
    const result = await checkForUpdate(baseConfig)
    expect(result).toBeNull()
  })

  test('respects check interval throttling', async () => {
    process.env.QUBIT_HOME = tmpDir
    const statePath = join(tmpDir, 'ota-state.json')
    // Write a state that was checked very recently
    writeFileSync(statePath, JSON.stringify({
      lastCheckAt: Date.now(),
      latestVersion: null,
      updateAvailable: false,
      updateApplied: false,
    }), { mode: 0o600 })

    const config = { ...baseConfig, checkIntervalMs: 999_999_999 } // Very long interval
    const result = await checkForUpdate(config)
    expect(result).toBeNull()
  })

  test('returns update message when cached state has update', async () => {
    process.env.QUBIT_HOME = tmpDir
    const statePath = join(tmpDir, 'ota-state.json')
    // Write state indicating an available update (checked recently)
    writeFileSync(statePath, JSON.stringify({
      lastCheckAt: Date.now(),
      latestVersion: '99.0.0',
      updateAvailable: true,
      updateApplied: false,
    }), { mode: 0o600 })

    const config = { ...baseConfig, checkIntervalMs: 999_999_999 }
    const result = await checkForUpdate(config)
    expect(result).toContain('99.0.0')
    expect(result).toContain('qubit update')
  })

  test('prefers a signed manifest when configured', async () => {
    process.env.QUBIT_HOME = tmpDir
    const fixture = await createSignedManifestFixture('0.2.0')
    globalThis.fetch = async () => new Response(JSON.stringify(fixture.manifest), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })

    const result = await checkForUpdate({
      ...baseConfig,
      manifestUrl: 'https://updates.qubit.sh/v1/updates/check',
      manifestPublicKey: fixture.publicKeyPem,
      product: 'qubit',
      platform: 'linux',
      arch: 'x64',
    })

    expect(result).toContain('0.2.0')
    expect(result).toContain('stable')
  })

  test('rejects an invalid signed manifest', async () => {
    process.env.QUBIT_HOME = tmpDir
    const fixture = await createSignedManifestFixture('0.2.0')
    globalThis.fetch = async () => new Response(JSON.stringify({
      ...fixture.manifest,
      version: '9.9.9',
    }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })

    const result = await checkForUpdate({
      ...baseConfig,
      manifestUrl: 'https://updates.qubit.sh/v1/updates/check',
      manifestPublicKey: fixture.publicKeyPem,
      product: 'qubit',
      platform: 'linux',
      arch: 'x64',
    })

    expect(result).toBeNull()
    const state = JSON.parse(readFileSync(join(tmpDir, 'ota-state.json'), 'utf-8')) as {
      lastCheckResult?: string
    }
    expect(state.lastCheckResult).toBe('invalid_signature')
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// BUILD CONFIG VALIDATION (REQ-DIST-01)
// ═══════════════════════════════════════════════════════════════════════════

describe('build targets', () => {
  test('build-binary.ts has all 5 platform targets', async () => {
    const buildScript = readFileSync(
      join(import.meta.dir, '../../../../scripts/build-binary.ts'),
      'utf-8',
    )
    expect(buildScript).toContain('bun-linux-x64')
    expect(buildScript).toContain('bun-linux-arm64')
    expect(buildScript).toContain('bun-darwin-arm64')
    expect(buildScript).toContain('bun-darwin-x64')
    expect(buildScript).toContain('bun-windows-x64')
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// RELEASE WORKFLOW VALIDATION (REQ-DIST-02, REQ-DIST-03)
// ═══════════════════════════════════════════════════════════════════════════

describe('release workflow', () => {
  test('release.yml includes all platform targets', () => {
    const workflow = readFileSync(
      join(import.meta.dir, '../../../../.github/workflows/release.yml'),
      'utf-8',
    )
    expect(workflow).toContain('bun-linux-x64')
    expect(workflow).toContain('bun-linux-arm64')
    expect(workflow).toContain('bun-darwin-arm64')
    expect(workflow).toContain('bun-darwin-x64')
    expect(workflow).toContain('bun-windows-x64')
  })

  test('release.yml has CDN upload job', () => {
    const workflow = readFileSync(
      join(import.meta.dir, '../../../../.github/workflows/release.yml'),
      'utf-8',
    )
    expect(workflow).toContain('cdn:')
    expect(workflow).toContain('aws s3 cp')
    expect(workflow).toContain('cloudfront create-invalidation')
  })

  test('release.yml has homebrew update job', () => {
    const workflow = readFileSync(
      join(import.meta.dir, '../../../../.github/workflows/release.yml'),
      'utf-8',
    )
    expect(workflow).toContain('homebrew:')
    expect(workflow).toContain('update-homebrew.ts')
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// INSTALLER VALIDATION (REQ-DIST-04)
// ═══════════════════════════════════════════════════════════════════════════

describe('installer scripts', () => {
  test('install.sh exists and detects platforms', () => {
    const install = readFileSync(
      join(import.meta.dir, '../../../../scripts/install.sh'),
      'utf-8',
    )
    expect(install).toContain('detect_platform')
    expect(install).toContain('sha256sum')
    expect(install).toContain('qubit')
  })

  test('homebrew formula has all platform blocks', () => {
    const formula = readFileSync(
      join(import.meta.dir, '../../../../packaging/homebrew/qubit.rb'),
      'utf-8',
    )
    expect(formula).toContain('darwin-arm64')
    expect(formula).toContain('darwin-x64')
    expect(formula).toContain('linux-x64')
    expect(formula).toContain('QUBIT_MANAGED')
  })

  test('deb build script references correct binary', () => {
    const deb = readFileSync(
      join(import.meta.dir, '../../../../scripts/build-deb.sh'),
      'utf-8',
    )
    expect(deb).toContain('dpkg-deb')
    expect(deb).toContain('qubit')
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// CLI BOOT INTEGRATION (REQ-DIST-05)
// ═══════════════════════════════════════════════════════════════════════════

describe('CLI boot integration', () => {
  test('index.ts imports OTA check', () => {
    const index = readFileSync(
      join(import.meta.dir, '../../../../apps/qubit-cli/src/index.ts'),
      'utf-8',
    )
    expect(index).toContain('checkForUpdate')
    expect(index).toContain('@qubit/core/distribution')
  })
})
