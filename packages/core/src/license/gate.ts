/**
 * License gate — enforces licensing at CLI boot.
 *
 * REQ-DRM-02: License checked at CLI boot, cached with TTL
 * REQ-DRM-03: Graceful degradation on license expiry (read-only mode)
 *
 * Source patterns:
 * - srcodes/picoclaw/pkg/auth/store.go (IsExpired/NeedsRefresh lifecycle)
 * - srcodes/openclaw/ model-fallback (degradation tiers)
 *
 * Decision flow:
 *   1. Check QUBIT_LICENSE_KEY env var (direct JWT override)
 *   2. Load from cache (~/.qubit/license.json)
 *   3. If cache is stale, attempt online re-verification
 *   4. If offline + within grace period → use cached license
 *   5. If offline + grace expired → degraded mode
 *   6. If no license at all → free tier
 *
 * R-05: Network verification is injected as a callback.
 */

import { LicenseCache } from './cache.js'
import { verifyLicenseToken, parseLicenseClaims } from './verifier.js'
import type {
  LicenseConfig,
  LicenseToken,
  LicenseStatus,
  DegradationMode,
  LicenseTier,
  UpdateChannel,
} from './types.js'

// ── Types ────────────────────────────────────────────────────────────────────

export interface LicenseState {
  status: LicenseStatus
  tier: LicenseTier
  mode: DegradationMode
  token: LicenseToken | null
  message?: string
}

/** Callback for online license refresh — injected, not hardcoded */
export type FetchLicenseFn = () => Promise<string | null>

// ── Tier → Mode mapping ─────────────────────────────────────────────────────

function modeForStatus(status: LicenseStatus): DegradationMode {
  switch (status) {
    case 'active':
    case 'trial':
      return 'full'
    case 'expired':
    case 'suspended':
      return 'full'
    case 'revoked':
    case 'unknown':
      return 'blocked'
  }
}

function isOfflineGraceValid(token: LicenseToken | null, cacheGraceExpired: boolean): boolean {
  if (!cacheGraceExpired) return true
  if (!token?.grace_until) return false
  return token.grace_until >= Math.floor(Date.now() / 1000)
}

function isFreeLocalFirstState(state: Pick<LicenseState, 'tier' | 'token'>): boolean {
  return state.tier === 'free' || state.token === null
}

// ── LicenseGate ──────────────────────────────────────────────────────────────

export class LicenseGate {
  private readonly cache: LicenseCache
  private readonly config: LicenseConfig
  private _state: LicenseState | null = null

  constructor(config: LicenseConfig, cache?: LicenseCache) {
    this.config = config
    this.cache = cache ?? new LicenseCache({
      cacheTtlMs: config.cacheTtlMs,
      offlineGraceMs: config.offlineGraceMs,
    })
  }

  /**
   * Run the full license check sequence.
   * Call this once at CLI boot before entering the main loop.
   *
   * @param fetchLicense - Optional callback to fetch a fresh JWT from the API
   */
  async enforce(fetchLicense?: FetchLicenseFn): Promise<LicenseState> {
    // 1. Check env override
    const envKey = process.env.QUBIT_LICENSE_KEY?.trim()
    if (envKey) {
      const result = await verifyLicenseToken(envKey, this.config)
      if (result.valid && result.token) {
        this.cache.save(envKey, result.token)
        this._state = {
          status: 'active',
          tier: result.token.tier,
          mode: 'full',
          token: result.token,
        }
        return this._state
      }
      // Env key invalid — fall through to cache
    }

    // 2. Load from cache
    const cached = this.cache.load()

    if (cached) {
      // 3. If cache is fresh and token not expired → use it
      if (!this.cache.isStale() && !this.cache.isTokenExpired()) {
        this._state = {
          status: 'active',
          tier: cached.token.tier,
          mode: 'full',
          token: cached.token,
        }
        return this._state
      }

      // 4. Cache stale → try online refresh
      if (fetchLicense) {
        try {
          const freshJwt = await fetchLicense()
          if (freshJwt) {
            const result = await verifyLicenseToken(freshJwt, this.config)
            if (result.valid && result.token) {
              this.cache.save(freshJwt, result.token)
              this._state = {
                status: 'active',
                tier: result.token.tier,
                mode: 'full',
                token: result.token,
              }
              return this._state
            }

            // Fresh token present but invalid (e.g., revoked)
            if (result.status === 'expired') {
              this._state = {
                status: 'expired',
                tier: cached.token.tier,
                mode: 'full',
                token: cached.token,
                message: 'Premium entitlement expired. Local-first core remains available until renewal or refresh.',
              }
              return this._state
            }
          }
        } catch {
          // Network error — fall through to offline logic
        }
      }

      // 5. Offline — check grace period
      if (isOfflineGraceValid(cached.token, this.cache.isGraceExpired())) {
        // Within grace: use cached license but note it's stale
        this.cache.touch()
        const status: LicenseStatus = this.cache.isTokenExpired() ? 'expired' : 'active'
        this._state = {
          status,
          tier: cached.token.tier,
          mode: modeForStatus(status),
          token: cached.token,
          message: this.cache.isTokenExpired()
            ? 'Premium entitlement expired, but offline grace is still active.'
            : undefined,
        }
        return this._state
      }

      // 6. Grace period expired
      this._state = {
        status: 'expired',
        tier: cached.token.tier,
        mode: cached.token.tier === 'free' ? 'full' : 'full',
        token: cached.token,
        message: 'Premium entitlement refresh is required. Premium features may be unavailable until you reconnect or renew.',
      }
      return this._state
    }

    // 7. No license at all — free tier
    this._state = {
      status: 'active',
      tier: 'free',
      mode: 'full',
      token: null,
      message: undefined,
    }
    return this._state
  }

  /**
   * Get current license state (after enforce() has been called).
   */
  getState(): LicenseState {
    return this._state ?? {
      status: 'unknown',
      tier: 'free',
      mode: 'full',
      token: null,
    }
  }

  /**
   * Check if a specific feature is available under the current license.
   */
  hasFeature(feature: string): boolean {
    const token = this._state?.token
    if (!token?.features) return false
    return token.features.includes(feature)
  }

  /**
   * Check whether the current entitlement allows the requested update channel.
   * Local-first/free behavior always allows stable.
   */
  canAccessChannel(channel: UpdateChannel): boolean {
    const state = this.getState()
    if (channel === 'stable' && isFreeLocalFirstState(state)) {
      return true
    }

    const token = state.token
    if (!token) {
      return channel === 'stable'
    }

    if (token.channel_access?.includes(channel)) {
      return true
    }

    if (channel === 'beta') return this.hasFeature('premium_updates_beta')
    if (channel === 'dev') return this.hasFeature('premium_updates_dev')
    return channel === 'stable'
  }

  /**
   * Check if the current mode allows writes (tool calls, file edits, etc.).
   */
  canWrite(): boolean {
    return this.getState().mode === 'full'
  }

  /**
   * Handle explicit logout — clear cache and reset state.
   */
  logout(): void {
    this.cache.clear()
    this._state = null
  }
}
