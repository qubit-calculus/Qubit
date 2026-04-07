/**
 * Launcher login page
 * Ported from srcodes/picoclaw/web/frontend/src/routes/launcher-login.tsx
 */

import { useState } from 'react'
import { dashboardFetch } from '@/api/http'

export function LauncherLoginPage() {
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await dashboardFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      if (res.ok) {
        globalThis.location.assign('/')
      } else {
        setError('Invalid token')
      }
    } catch {
      setError('Connection failed')
    }
    setLoading(false)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900">
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-lg border border-slate-700 bg-slate-800 p-8">
        <h1 className="mb-6 text-xl font-bold text-white">Qubit Dashboard</h1>
        <label className="mb-2 block text-sm text-slate-300">Dashboard Token</label>
        <input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="mb-4 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white"
          placeholder="Enter token..."
          autoFocus
        />
        {error && <p className="mb-4 text-sm text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={loading || !token}
          className="w-full rounded bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {loading ? 'Logging in...' : 'Login'}
        </button>
      </form>
    </div>
  )
}
