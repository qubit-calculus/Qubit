/**
 * Config editor page
 * Ported from srcodes/picoclaw/web/frontend/src/routes/config.tsx
 */

import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { getAppConfig } from '@/api/channels'
import { apiRequest } from '@/api/http'

export function ConfigPage() {
  const [config, setConfig] = useState<Record<string, unknown> | null>(null)
  const [raw, setRaw] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getAppConfig()
      .then((c) => { setConfig(c); setRaw(JSON.stringify(c, null, 2)) })
      .catch(() => {})
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      const parsed = JSON.parse(raw)
      await apiRequest('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      })
      setConfig(parsed)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed')
    }
    setSaving(false)
  }

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Configuration"
        description="Edit system configuration"
        actions={
          <button onClick={handleSave} disabled={saving} className="rounded bg-indigo-600 px-4 py-2 text-sm hover:bg-indigo-500 disabled:opacity-50">
            {saving ? 'Saving...' : 'Save'}
          </button>
        }
      />
      {error && <div className="mb-4 rounded bg-red-900 p-3 text-sm text-red-200">{error}</div>}
      <textarea
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        className="flex-1 rounded-lg border border-slate-700 bg-slate-800 p-4 font-mono text-sm text-slate-200"
        spellCheck={false}
      />
    </div>
  )
}
