/**
 * Tools management page
 * Ported from srcodes/picoclaw/web/frontend/src/routes/agent/tools.tsx
 */

import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { getTools, setToolEnabled, type ToolItem } from '@/api/tools'

export function ToolsPage() {
  const [tools, setTools] = useState<ToolItem[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = () => {
    setLoading(true)
    getTools()
      .then((r) => setTools(r.tools))
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(refresh, [])

  const toggle = async (name: string, enabled: boolean) => {
    await setToolEnabled(name, enabled)
    refresh()
  }

  const grouped = tools.reduce<Record<string, ToolItem[]>>((acc, t) => {
    ;(acc[t.category] ??= []).push(t)
    return acc
  }, {})

  return (
    <div>
      <PageHeader title="Tools" description="Enable or disable agent tools" />
      {loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([cat, items]) => (
            <div key={cat}>
              <h3 className="mb-2 text-sm font-semibold uppercase text-slate-400">{cat}</h3>
              <div className="space-y-1">
                {items.map((t) => (
                  <div key={t.name} className="flex items-center justify-between rounded bg-slate-800 px-4 py-2">
                    <div>
                      <span className="text-sm font-medium text-white">{t.name}</span>
                      <span className="ml-2 text-xs text-slate-400">{t.description}</span>
                    </div>
                    <button
                      onClick={() => toggle(t.name, t.status !== 'enabled')}
                      className={`rounded px-3 py-1 text-xs ${t.status === 'enabled' ? 'bg-green-800 text-green-200' : 'bg-slate-700 text-slate-300'}`}
                    >
                      {t.status === 'enabled' ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
