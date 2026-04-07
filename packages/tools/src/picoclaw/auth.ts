/**
 * PKCE OAuth + token storage — ported from picoclaw/pkg/auth/
 *
 * Supports browser-based PKCE, device code flow, and manual token paste.
 * Stores credentials in ~/.qubit/auth.json with 0o600 perms.
 */

import { randomBytes, createHash } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { homedir } from 'node:os'

// ── Types ────────────────────────────────────────────────────────────────────

export interface OAuthProviderConfig {
  issuer: string
  clientId: string
  clientSecret?: string
  tokenUrl: string
  authorizeUrl: string
  scopes: string[]
  localPort: number
}

export interface PKCECodes {
  codeVerifier: string
  codeChallenge: string
}

export interface AuthCredential {
  accessToken: string
  refreshToken?: string
  accountId?: string
  expiresAt?: number
  provider: string
  authMethod: string
  email?: string
  projectId?: string
}

// ── Constants ────────────────────────────────────────────────────────────────

const AUTH_DIR = join(homedir(), '.qubit')
const AUTH_FILE = join(AUTH_DIR, 'auth.json')
const REFRESH_BUFFER_MS = 5 * 60_000 // 5 min before expiry
const DEVICE_CODE_TIMEOUT_MS = 15 * 60_000 // 15 min max

// ── PKCE ─────────────────────────────────────────────────────────────────────

export function generatePKCE(): PKCECodes {
  const codeVerifier = randomBytes(64).toString('hex')
  const codeChallenge = createHash('sha256')
    .update(codeVerifier)
    .digest('base64url')
  return { codeVerifier, codeChallenge }
}

export function generateState(): string {
  return randomBytes(32).toString('hex')
}

export function buildAuthorizeUrl(
  config: OAuthProviderConfig,
  pkce: PKCECodes,
  state: string,
  redirectUri: string,
): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: config.clientId,
    redirect_uri: redirectUri,
    scope: config.scopes.join(' '),
    state,
    code_challenge: pkce.codeChallenge,
    code_challenge_method: 'S256',
  })
  return `${config.authorizeUrl}?${params.toString()}`
}

// ── Token Exchange ───────────────────────────────────────────────────────────

export async function exchangeCodeForTokens(
  config: OAuthProviderConfig,
  code: string,
  codeVerifier: string,
  redirectUri: string,
): Promise<AuthCredential> {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    code_verifier: codeVerifier,
    redirect_uri: redirectUri,
    client_id: config.clientId,
  })
  if (config.clientSecret) {
    body.set('client_secret', config.clientSecret)
  }

  const res = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })
  if (!res.ok) {
    throw new Error(`Token exchange failed: ${res.status} ${await res.text()}`)
  }

  const data = (await res.json()) as Record<string, unknown>
  return tokenResponseToCredential(data, config.issuer, 'pkce_browser')
}

export async function refreshAccessToken(
  config: OAuthProviderConfig,
  refreshToken: string,
): Promise<AuthCredential> {
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: config.clientId,
  })
  if (config.clientSecret) {
    body.set('client_secret', config.clientSecret)
  }

  const res = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })
  if (!res.ok) {
    throw new Error(`Token refresh failed: ${res.status} ${await res.text()}`)
  }

  const data = (await res.json()) as Record<string, unknown>
  return tokenResponseToCredential(data, config.issuer, 'refresh')
}

function tokenResponseToCredential(
  data: Record<string, unknown>,
  provider: string,
  authMethod: string,
): AuthCredential {
  const expiresIn = typeof data.expires_in === 'number' ? data.expires_in : undefined
  return {
    accessToken: data.access_token as string,
    refreshToken: (data.refresh_token as string) ?? undefined,
    accountId: (data.account_id as string) ?? undefined,
    expiresAt: expiresIn ? Date.now() + expiresIn * 1000 : undefined,
    provider,
    authMethod,
    email: (data.email as string) ?? undefined,
  }
}

// ── Device Code Flow ─────────────────────────────────────────────────────────

export interface DeviceCodeResponse {
  deviceCode: string
  userCode: string
  verificationUri: string
  interval: number
}

export async function pollDeviceCode(
  tokenUrl: string,
  deviceCode: string,
  clientId: string,
  interval: number,
  signal?: AbortSignal,
): Promise<AuthCredential> {
  const deadline = Date.now() + DEVICE_CODE_TIMEOUT_MS
  const pollInterval = Math.max(interval, 5) * 1000

  while (Date.now() < deadline) {
    if (signal?.aborted) throw new Error('Device code flow aborted')

    const body = new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      device_code: deviceCode,
      client_id: clientId,
    })

    const res = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    })

    if (res.ok) {
      const data = (await res.json()) as Record<string, unknown>
      return tokenResponseToCredential(data, 'device_code', 'device_code')
    }

    const errData = (await res.json()) as Record<string, string>
    if (errData.error === 'authorization_pending' || errData.error === 'slow_down') {
      await new Promise((r) => setTimeout(r, pollInterval))
      continue
    }
    throw new Error(`Device code error: ${errData.error}`)
  }

  throw new Error('Device code flow timed out')
}

// ── Credential Storage ───────────────────────────────────────────────────────

type AuthStore = Record<string, AuthCredential>

export async function loadStore(): Promise<AuthStore> {
  try {
    const raw = await readFile(AUTH_FILE, 'utf-8')
    return JSON.parse(raw) as AuthStore
  } catch {
    return {}
  }
}

export async function saveStore(store: AuthStore): Promise<void> {
  await mkdir(AUTH_DIR, { recursive: true })
  const tmp = `${AUTH_FILE}.tmp.${process.pid}`
  await writeFile(tmp, JSON.stringify(store, null, 2), { mode: 0o600 })
  // Atomic rename
  const { rename } = await import('node:fs/promises')
  await rename(tmp, AUTH_FILE)
}

export async function getCredential(
  provider: string,
): Promise<AuthCredential | null> {
  const store = await loadStore()
  return store[provider] ?? null
}

export async function setCredential(
  provider: string,
  cred: AuthCredential,
): Promise<void> {
  const store = await loadStore()
  store[provider] = cred
  await saveStore(store)
}

export async function deleteCredential(provider: string): Promise<void> {
  const store = await loadStore()
  delete store[provider]
  await saveStore(store)
}

/** Check if credential has expired */
export function isExpired(cred: AuthCredential): boolean {
  if (!cred.expiresAt) return false
  return Date.now() >= cred.expiresAt
}

/** Check if credential needs proactive refresh (5-min buffer) */
export function needsRefresh(cred: AuthCredential): boolean {
  if (!cred.expiresAt) return false
  return Date.now() >= cred.expiresAt - REFRESH_BUFFER_MS
}
