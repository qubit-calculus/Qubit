/**
 * Dashboard cookie-based auth middleware
 * Ported from srcodes/picoclaw/web/backend/middleware/launcher_dashboard_auth.go
 */

export const COOKIE_NAME = 'qubit_dashboard_auth'
const SESSION_MAX_AGE = 7 * 24 * 3600 // 7 days
const MAC_LABEL = 'qubit-dashboard-v1'

/** Compute HMAC-based session cookie value. */
export async function sessionCookieValue(
  signingKey: Uint8Array,
  dashboardToken: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    signingKey,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const data = new TextEncoder().encode(MAC_LABEL + '\0' + dashboardToken)
  const sig = await crypto.subtle.sign('HMAC', key, data)
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/** Parse cookie header and return value for the dashboard auth cookie. */
function parseCookieValue(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null
  for (const pair of cookieHeader.split(';')) {
    const [name, ...rest] = pair.trim().split('=')
    if (name === COOKIE_NAME) return rest.join('=')
  }
  return null
}

/** Constant-time string comparison. */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  const ab = new TextEncoder().encode(a)
  const bb = new TextEncoder().encode(b)
  let result = 0
  for (let i = 0; i < ab.length; i++) result |= ab[i] ^ bb[i]
  return result === 0
}

export interface DashboardAuthConfig {
  expectedCookie: string
  token: string
}

/** Check request for valid dashboard auth (cookie or Bearer token). */
export function isDashboardAuthed(
  request: Request,
  config: DashboardAuthConfig,
): boolean {
  // Check cookie
  const cookie = parseCookieValue(request.headers.get('cookie'))
  if (cookie && timingSafeEqual(cookie, config.expectedCookie)) return true

  // Check Bearer token
  const auth = request.headers.get('authorization')
  if (auth?.startsWith('Bearer ')) {
    const token = auth.slice(7)
    if (token && timingSafeEqual(token, config.token)) return true
  }

  return false
}

/** Build a Set-Cookie header string for the dashboard session. */
export function buildSessionCookie(
  value: string,
  secure: boolean,
): string {
  const parts = [
    `${COOKIE_NAME}=${value}`,
    'Path=/',
    `Max-Age=${SESSION_MAX_AGE}`,
    'HttpOnly',
    'SameSite=Lax',
  ]
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

/** Build a clearing Set-Cookie header. */
export function buildClearCookie(secure: boolean): string {
  const parts = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=-1',
    'HttpOnly',
    'SameSite=Lax',
  ]
  if (secure) parts.push('Secure')
  return parts.join('; ')
}
