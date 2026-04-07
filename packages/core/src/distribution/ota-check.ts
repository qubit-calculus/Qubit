/**
 * OTA update check — non-blocking background update at CLI boot.
 *
 * REQ-DIST-05: Silent OTA with --disable-ota enterprise flag.
 *
 * Respects:
 * - QUBIT_MANAGED env (homebrew/apt → skip OTA, defer to package manager)
 * - --disable-ota CLI flag (enterprise deployments)
 * - QUBIT_DISABLE_OTA env var
 * - Network timeout (3s — never blocks boot)
 *
 * Source pattern: srcodes/picoclaw/pkg/updater/updater.go → updateSelf()
 */

import { join } from 'node:path'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import type { UpdateChannel } from '../license/types.js'
import type { SignedUpdateManifest, UpdateProduct } from './manifest.js'
import { verifySignedManifest } from './manifest.js'

// ── Types ────────────────────────────────────────────────────────────────────

export interface OtaConfig {
  /** GitHub owner for release checks */
  owner: string
  /** GitHub repo name */
  repo: string
  /** Current version (from MACRO.VERSION or package.json) */
  currentVersion: string
  /** Path to the running executable */
  execPath: string
  /** Minimum interval between update checks in ms (default: 24h) */
  checkIntervalMs?: number
  /** Requested release channel */
  channel?: UpdateChannel
  /** Optional signed entitlement JWT or opaque entitlement reference */
  entitlement?: string | null
  /** Optional managed install label used for update guidance */
  managedBy?: string
  /** Preferred signed update-manifest endpoint */
  manifestUrl?: string
  /** Product surface requesting updates */
  product?: UpdateProduct
  /** Runtime platform for update selection */
  platform?: string
  /** Runtime architecture for update selection */
  arch?: string
  /** Public key used to verify signed manifests */
  manifestPublicKey?: string
  /** Injectable fetcher for tests / alternate runtimes */
  fetcher?: typeof fetch
}

interface OtaState {
  lastCheckAt: number
  latestVersion: string | null
  updateAvailable: boolean
  updateApplied: boolean
  lastChannel?: UpdateChannel
  lastCheckResult?: 'ok' | 'offline' | 'unauthorized' | 'managed_skip' | 'invalid_signature'
  lastManifestVersion?: number
  lastManifestSha256?: string
}

// ── Constants ────────────────────────────────────────────────────────────────

const DEFAULT_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000 // 24 hours
const CHECK_TIMEOUT_MS = 3000 // 3 seconds — never block boot

interface UpdateCheckOutcome {
  latestVersion: string
  manifestVersion?: number
  manifestSha256?: string
}

// ── State persistence ────────────────────────────────────────────────────────

function getStatePath(): string {
  const qubitHome = process.env.QUBIT_HOME ?? join(homedir(), '.qubit')
  return join(qubitHome, 'ota-state.json')
}

function loadState(): OtaState {
  try {
    const path = getStatePath()
    if (!existsSync(path)) return {
      lastCheckAt: 0,
      latestVersion: null,
      updateAvailable: false,
      updateApplied: false,
      lastChannel: 'stable',
    }
    const parsed = JSON.parse(readFileSync(path, 'utf-8')) as Partial<OtaState>
    return {
      lastCheckAt: parsed.lastCheckAt ?? 0,
      latestVersion: parsed.latestVersion ?? null,
      updateAvailable: parsed.updateAvailable ?? false,
      updateApplied: parsed.updateApplied ?? false,
      lastChannel: parsed.lastChannel ?? 'stable',
      lastCheckResult: parsed.lastCheckResult,
      lastManifestVersion: parsed.lastManifestVersion,
      lastManifestSha256: parsed.lastManifestSha256,
    }
  } catch {
    return {
      lastCheckAt: 0,
      latestVersion: null,
      updateAvailable: false,
      updateApplied: false,
      lastChannel: 'stable',
    }
  }
}

function saveState(state: OtaState): void {
  try {
    const path = getStatePath()
    mkdirSync(join(path, '..'), { recursive: true })
    writeFileSync(path, JSON.stringify(state, null, 2), { mode: 0o600 })
  } catch { /* best effort */ }
}

// ── Version comparison ───────────────────────────────────────────────────────

function isNewer(latest: string, current: string): boolean {
  const l = latest.replace(/^v/, '').split('.').map(Number)
  const c = current.replace(/^v/, '').split('.').map(Number)
  for (let i = 0; i < Math.max(l.length, c.length); i++) {
    const lv = l[i] ?? 0
    const cv = c[i] ?? 0
    if (lv > cv) return true
    if (lv < cv) return false
  }
  return false
}

function resolveFetch(fetcher?: typeof fetch): typeof fetch {
  return fetcher ?? fetch
}

function buildManifestUrl(config: OtaConfig, channel: UpdateChannel): string | null {
  if (!config.manifestUrl || !config.product || !config.platform || !config.arch) {
    return null
  }

  const url = new URL(config.manifestUrl)
  url.searchParams.set('product', config.product)
  url.searchParams.set('channel', channel)
  url.searchParams.set('platform', config.platform)
  url.searchParams.set('arch', config.arch)
  url.searchParams.set('current_version', config.currentVersion)
  if (config.managedBy) url.searchParams.set('managed_by', config.managedBy)
  return url.toString()
}

async function fetchManifestUpdate(
  config: OtaConfig,
  channel: UpdateChannel,
): Promise<UpdateCheckOutcome | 'unauthorized' | 'invalid_signature' | null> {
  const url = buildManifestUrl(config, channel)
  if (!url || !config.manifestPublicKey) return null

  const headers: Record<string, string> = {
    Accept: 'application/json',
  }
  if (config.entitlement) {
    headers.Authorization = `Bearer ${config.entitlement}`
  }

  const response = await resolveFetch(config.fetcher)(url, {
    headers,
    signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
  })

  if (response.status === 401 || response.status === 403) {
    return 'unauthorized'
  }

  if (!response.ok) {
    throw new Error(`Manifest update check failed with status ${response.status}`)
  }

  const signedManifest = await response.json() as SignedUpdateManifest
  const verified = await verifySignedManifest(signedManifest, config.manifestPublicKey)
  if (!verified.valid || !verified.manifest) {
    return 'invalid_signature'
  }

  const manifest = verified.manifest
  if (
    manifest.product !== config.product ||
    manifest.channel !== channel ||
    manifest.platform !== config.platform ||
    manifest.arch !== config.arch
  ) {
    return 'invalid_signature'
  }

  return {
    latestVersion: manifest.version,
    manifestVersion: manifest.manifest_version,
    manifestSha256: manifest.artifact_sha256,
  }
}

async function fetchGithubLatest(config: OtaConfig): Promise<UpdateCheckOutcome | null> {
  const url = `https://api.github.com/repos/${config.owner}/${config.repo}/releases/latest`
  const res = await resolveFetch(config.fetcher)(url, {
    headers: { Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
  })

  if (!res.ok) return null

  const data = (await res.json()) as { tag_name?: string }
  const latest = data.tag_name?.replace(/^v/, '')
  if (!latest) return null

  return { latestVersion: latest }
}

// ── OTA Skip check ──────────────────────────────────────────────────────────

/**
 * Determine if OTA should be skipped.
 */
export function shouldSkipOta(): { skip: boolean; reason?: string } {
  // Enterprise flag
  if (process.argv.includes('--disable-ota') || process.env.QUBIT_DISABLE_OTA === '1') {
    return { skip: true, reason: 'OTA disabled via flag' }
  }

  // Managed installations (Homebrew, APT, etc.)
  const managed = process.env.QUBIT_MANAGED
  if (managed) {
    return { skip: true, reason: `Updates managed by ${managed}` }
  }

  // Dev/CI environments
  if (process.env.CI || process.env.QUBIT_DEV) {
    return { skip: true, reason: 'CI/dev environment' }
  }

  return { skip: false }
}

// ── Main OTA check ──────────────────────────────────────────────────────────

/**
 * Non-blocking OTA update check. Runs in the background with a short timeout.
 *
 * Returns a message string if an update is available (caller shows it),
 * or null if no update / check skipped.
 */
export async function checkForUpdate(config: OtaConfig): Promise<string | null> {
  const { skip, reason } = shouldSkipOta()
  const channel = config.channel ?? 'stable'
  if (skip) {
    const state = loadState()
    saveState({
      ...state,
      lastChannel: channel,
      lastCheckResult: 'managed_skip',
    })
    return null
  }

  const state = loadState()
  const interval = config.checkIntervalMs ?? DEFAULT_CHECK_INTERVAL_MS

  // Throttle: don't check more than once per interval
  if (Date.now() - state.lastCheckAt < interval) {
    // But if we already know about a pending update, remind user
    if (state.updateAvailable && state.latestVersion && (state.lastChannel ?? 'stable') === channel) {
      return `Update available on ${channel}: v${state.latestVersion} (current: v${config.currentVersion}). Run 'qubit update' to install.`
    }
    return null
  }

  try {
    const update =
      await fetchManifestUpdate(config, channel)
      ?? await fetchGithubLatest(config)

    if (update === 'unauthorized') {
      state.lastCheckAt = Date.now()
      state.lastChannel = channel
      state.lastCheckResult = 'unauthorized'
      saveState(state)
      return null
    }

    if (update === 'invalid_signature') {
      state.lastCheckAt = Date.now()
      state.lastChannel = channel
      state.lastCheckResult = 'invalid_signature'
      saveState(state)
      return null
    }

    if (!update) return null

    state.lastCheckAt = Date.now()
    state.latestVersion = update.latestVersion
    state.lastChannel = channel
    state.lastCheckResult = 'ok'
    state.lastManifestVersion = update.manifestVersion
    state.lastManifestSha256 = update.manifestSha256

    if (isNewer(update.latestVersion, config.currentVersion)) {
      state.updateAvailable = true
      saveState(state)
      return `Update available on ${channel}: v${update.latestVersion} (current: v${config.currentVersion}). Run 'qubit update' to install.`
    }

    state.updateAvailable = false
    saveState(state)
    return null
  } catch {
    // Network error — silently skip, never block boot
    state.lastCheckAt = Date.now()
    state.lastChannel = channel
    state.lastCheckResult = 'offline'
    saveState(state)
    return null
  }
}

/**
 * Apply a pending update using the updater module.
 * Called explicitly by `qubit update` command.
 */
export async function applyPendingUpdate(config: OtaConfig): Promise<{
  applied: boolean
  version?: string
  error?: string
}> {
  void config
  return {
    applied: false,
    error: 'OTA apply is not wired in @qubit/core yet. Converge updater ownership before enabling self-update.',
  }
}
