export function parseConnectUrl(ccUrl: string): {
  serverUrl: string
  authToken?: string
} {
  if (ccUrl.startsWith('cc+unix://')) {
    const [rawSocketPath, rawQuery = ''] = ccUrl
      .slice('cc+unix://'.length)
      .split('?')
    const params = new URLSearchParams(rawQuery)

    return {
      serverUrl: `unix:${decodeURIComponent(rawSocketPath)}`,
      authToken:
        params.get('authToken') ?? params.get('token') ?? undefined,
    }
  }

  const url = new URL(ccUrl.replace(/^cc:\/\//, 'http://'))

  return {
    serverUrl: `${url.protocol}//${url.host}${url.pathname === '/' ? '' : url.pathname}`,
    authToken:
      url.searchParams.get('authToken') ??
      url.searchParams.get('token') ??
      undefined,
  }
}