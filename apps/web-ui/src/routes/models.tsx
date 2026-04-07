/**
 * Models management page
 * Ported from srcodes/picoclaw/web/frontend/src/routes/models.tsx
 */

import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { getModels, deleteModel, setDefaultModel, type ModelInfo } from '@/api/models'

export function ModelsPage() {
  const [models, setModels] = useState<ModelInfo[]>([])
  const [defaultModelName, setDefaultModelName] = useState('')
  const [loading, setLoading] = useState(true)

  const refresh = () => {
    setLoading(true)
    getModels()
      .then((r) => { setModels(r.models); setDefaultModelName(r.default_model) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(refresh, [])

  const handleDelete = async (index: number) => {
    await deleteModel(index)
    refresh()
  }

  const handleSetDefault = async (name: string) => {
    await setDefaultModel(name)
    refresh()
  }

  return (
    <div>
      <PageHeader title="Models" description="Manage LLM model configurations" />
      {loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : (
        <div className="space-y-2">
          {models.map((m) => (
            <div key={m.index} className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800 p-4">
              <div className="flex items-center gap-3">
                <span className={`h-2 w-2 rounded-full ${m.status === 'available' ? 'bg-green-500' : m.status === 'unconfigured' ? 'bg-yellow-500' : 'bg-red-500'}`} />
                <div>
                  <div className="font-medium text-white">{m.model_name}</div>
                  <div className="text-xs text-slate-400">{m.model}{m.api_base ? ` @ ${m.api_base}` : ''}</div>
                </div>
                {m.is_default && <span className="rounded bg-indigo-600 px-2 py-0.5 text-xs">Default</span>}
              </div>
              <div className="flex gap-2">
                {!m.is_default && (
                  <button onClick={() => handleSetDefault(m.model_name)} className="rounded bg-slate-700 px-2 py-1 text-xs hover:bg-slate-600">
                    Set Default
                  </button>
                )}
                <button onClick={() => handleDelete(m.index)} className="rounded bg-red-800 px-2 py-1 text-xs hover:bg-red-700">
                  Delete
                </button>
              </div>
            </div>
          ))}
          {models.length === 0 && <p className="text-slate-500">No models configured</p>}
        </div>
      )}
    </div>
  )
}
