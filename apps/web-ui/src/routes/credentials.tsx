/**
 * OAuth credentials page
 * Ported from srcodes/picoclaw/web/frontend/src/routes/credentials.tsx
 */

import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { getOAuthProviders, logoutOAuth, loginOAuth, type OAuthProviderStatus } from '@/api/oauth'

export function CredentialsPage() {
  const [providers, setProviders] = useState<OAuthProviderStatus[]>([])

  const refresh = () => {
    getOAuthProviders().then((r) => setProviders(r.providers)).catch(() => {})
  }

  useEffect(refresh, [])

  const handleLogout = async (provider: OAuthProviderStatus['provider']) => {
    await logoutOAuth(provider)
    refresh()
  }

  const handleTokenPaste = async (provider: OAuthProviderStatus['provider']) => {
    const token = prompt(`Paste ${provider} API key:`)
    if (!token) return
    await loginOAuth({ provider, method: 'token', token })
    refresh()
  }

  return (
    <div>
      <PageHeader title="Credentials" description="Manage API keys and OAuth tokens" />
      <div className="space-y-3">
        {providers.map((p) => (
          <div key={p.provider} className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800 p-4">
            <div className="flex items-center gap-3">
              <span className={`h-3 w-3 rounded-full ${p.logged_in ? 'bg-green-500' : 'bg-slate-600'}`} />
              <div>
                <div className="font-medium text-white">{p.display_name}</div>
                <div className="text-xs text-slate-400">
                  {p.logged_in ? `Connected${p.email ? ` — ${p.email}` : ''}` : 'Not connected'}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => handleTokenPaste(p.provider)} className="rounded bg-slate-700 px-3 py-1 text-xs hover:bg-slate-600">
                Paste Token
              </button>
              {p.logged_in && (
                <button onClick={() => handleLogout(p.provider)} className="rounded bg-red-800 px-3 py-1 text-xs hover:bg-red-700">
                  Logout
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
