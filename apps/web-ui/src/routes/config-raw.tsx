/**
 * Raw config JSON editor
 * Ported from srcodes/picoclaw/web/frontend/src/routes/config.raw.tsx
 */

import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { getAppConfig } from '@/api/channels'
import { apiRequest } from '@/api/http'

export function ConfigRawPage() {
  const [raw, setRaw] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getAppConfig()
      .then((c) => setRaw(JSON.stringify(c, null, 2)))
      .catch(() => {})
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      await apiRequest('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: raw,
      })
    } catch { /* validation error */ }
    setSaving(false)
  }

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Raw Configuration"
        description="Direct JSON editor — use with caution"
        actions={
          <button onClick={handleSave} disabled={saving} className="rounded bg-indigo-600 px-4 py-2 text-sm hover:bg-indigo-500 disabled:opacity-50">
            {saving ? 'Saving...' : 'Save'}
          </button>
        }
      />
      <textarea
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        className="flex-1 rounded-lg border border-slate-700 bg-slate-800 p-4 font-mono text-xs text-green-300"
        spellCheck={false}
      />
    </div>
  )
}
