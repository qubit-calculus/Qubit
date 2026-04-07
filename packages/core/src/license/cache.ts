/**
 * License cache with TTL and offline grace period.
 *
 * REQ-DRM-02: License checked at CLI boot, cached with TTL
 * Source pattern: srcodes/picoclaw/pkg/auth/store.go (LoadStore/SaveStore, 0600 perms)
 *
 * Persists the last verified license to disk so the CLI can boot
 * without network access for up to 72 hours (configurable).
 *
 * Cache file: ~/.qubit/license.json (mode 0600)
 *
 * R-05: File I/O is isolated here — caller injects nothing.
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync, chmodSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'
import type { LicenseCacheEntry, LicenseToken } from './types.js'

// ── Constants ────────────────────────────────────────────────────────────────

/** 24 hours in ms */
const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000

/** 72 hours in ms */
const DEFAULT_OFFLINE_GRACE_MS = 72 * 60 * 60 * 1000

// ── LicenseCache ─────────────────────────────────────────────────────────────

export class LicenseCache {
  private readonly cachePath: string
  private readonly cacheTtlMs: number
  private readonly offlineGraceMs: number
  private _entry: LicenseCacheEntry | null = null

  constructor(opts?: {
    cachePath?: string
    cacheTtlMs?: number
    offlineGraceMs?: number
  }) {
    const qubitHome = process.env.QUBIT_HOME ?? join(homedir(), '.qubit')
    this.cachePath = opts?.cachePath ?? join(qubitHome, 'license.json')
    this.cacheTtlMs = opts?.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS
    this.offlineGraceMs = opts?.offlineGraceMs ?? DEFAULT_OFFLINE_GRACE_MS
  }

  /**
   * Load cached license from disk. Returns null if no cache or unreadable.
   */
  load(): LicenseCacheEntry | null {
    if (this._entry) return this._entry

    try {
      if (!existsSync(this.cachePath)) return null
      const raw = readFileSync(this.cachePath, 'utf-8')
      const entry = JSON.parse(raw) as LicenseCacheEntry

      // Basic shape validation
      if (!entry.jwt || !entry.token || !entry.cachedAt) return null

      this._entry = entry
      return entry
    } catch {
      return null
    }
  }

  /**
   * Save a verified license to disk cache.
   * File permissions: 0600 (owner read/write only).
   */
  save(jwt: string, token: LicenseToken): void {
    const entry: LicenseCacheEntry = {
      jwt,
      token,
      cachedAt: Date.now(),
      lastVerifiedAt: Date.now(),
    }

    try {
      mkdirSync(dirname(this.cachePath), { recursive: true })
      writeFileSync(this.cachePath, JSON.stringify(entry, null, 2), { mode: 0o600 })
      // Ensure permissions on existing file too
      chmodSync(this.cachePath, 0o600)
      this._entry = entry
    } catch {
      // Best effort — don't crash CLI on cache write failure
    }
  }

  /**
   * Check if the cache is stale (past TTL but might still be in grace period).
   */
  isStale(): boolean {
    const entry = this.load()
    if (!entry) return true
    return Date.now() - entry.lastVerifiedAt > this.cacheTtlMs
  }

  /**
   * Check if the offline grace period has expired.
   * If true, the user MUST be online to re-verify.
   */
  isGraceExpired(): boolean {
    const entry = this.load()
    if (!entry) return true
    return Date.now() - entry.lastVerifiedAt > this.offlineGraceMs
  }

  /**
   * Check if the token itself is expired (JWT exp claim).
   */
  isTokenExpired(): boolean {
    const entry = this.load()
    if (!entry) return true
    return entry.token.exp < Math.floor(Date.now() / 1000)
  }

  /**
   * Update the lastVerifiedAt timestamp after a successful online check.
   */
  touch(): void {
    const entry = this.load()
    if (!entry) return

    entry.lastVerifiedAt = Date.now()
    this._entry = entry

    try {
      writeFileSync(this.cachePath, JSON.stringify(entry, null, 2), { mode: 0o600 })
      chmodSync(this.cachePath, 0o600)
    } catch { /* best effort */ }
  }

  /**
   * Clear the cache (e.g., on logout or revocation).
   */
  clear(): void {
    this._entry = null
    try {
      if (existsSync(this.cachePath)) {
        writeFileSync(this.cachePath, '', { mode: 0o600 })
      }
    } catch { /* best effort */ }
  }

  /**
   * Get the cached token claims (if any).
   */
  getToken(): LicenseToken | null {
    return this.load()?.token ?? null
  }

  /**
   * Get the raw JWT string (for re-verification).
   */
  getJwt(): string | null {
    return this.load()?.jwt ?? null
  }
}
