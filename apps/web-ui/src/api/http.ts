/**
 * Dashboard API HTTP client
 * Ported from srcodes/picoclaw/web/frontend/src/api/http.ts
 */

/** Fetch with credentials; redirect to login on 401. */
export async function dashboardFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const res = await fetch(input, { credentials: 'same-origin', ...init })
  if (
    res.status === 401 &&
    res.headers.get('content-type')?.includes('application/json') &&
    typeof globalThis.location !== 'undefined' &&
    !globalThis.location.pathname.startsWith('/launcher-login')
  ) {
    globalThis.location.assign('/launcher-login')
  }
  return res
}

/** Typed API helper — JSON request & response. */
export async function apiRequest<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const res = await dashboardFetch(path, options)
  if (!res.ok) {
    let message = `API error: ${res.status} ${res.statusText}`
    try {
      const body = (await res.json()) as { error?: string; errors?: string[] }
      if (Array.isArray(body.errors) && body.errors.length) message = body.errors.join('; ')
      else if (body.error) message = body.error
    } catch { /* fallback */ }
    throw new Error(message)
  }
  return res.json() as Promise<T>
}
