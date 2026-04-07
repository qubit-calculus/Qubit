/**
 * Individual channel config page
 * Ported from srcodes/picoclaw/web/frontend/src/routes/channels/$name.tsx
 */

import { useEffect, useState } from 'react'
import { useParams } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { getChannelConfig, updateChannelConfig, type ChannelConfig } from '@/api/channels'

export function ChannelConfigPage() {
  const { name } = useParams({ strict: false })
  const [config, setConfig] = useState<ChannelConfig>({})
  const [saving, setSaving] = useState(false)
  const [raw, setRaw] = useState('')

  useEffect(() => {
    if (!name) return
    getChannelConfig(name)
      .then((r) => { setConfig(r.config); setRaw(JSON.stringify(r.config, null, 2)) })
      .catch(() => {})
  }, [name])

  const handleSave = async () => {
    if (!name) return
    setSaving(true)
    try {
      const parsed = JSON.parse(raw)
      await updateChannelConfig(name, parsed)
      setConfig(parsed)
    } catch { /* invalid JSON */ }
    setSaving(false)
  }

  return (
    <div>
      <PageHeader
        title={name ?? 'Channel'}
        description="Edit channel configuration"
        actions={
          <button onClick={handleSave} disabled={saving} className="rounded bg-indigo-600 px-4 py-2 text-sm hover:bg-indigo-500 disabled:opacity-50">
            {saving ? 'Saving...' : 'Save'}
          </button>
        }
      />
      <textarea
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        className="h-64 w-full rounded-lg border border-slate-700 bg-slate-800 p-4 font-mono text-sm text-slate-200"
        spellCheck={false}
      />
    </div>
  )
}
