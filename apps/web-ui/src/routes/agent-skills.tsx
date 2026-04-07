/**
 * Skills management page
 * Ported from srcodes/picoclaw/web/frontend/src/routes/agent/skills.tsx
 */

import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { getSkills, uninstallSkill, type SkillItem } from '@/api/skills'

export function SkillsPage() {
  const [skills, setSkills] = useState<SkillItem[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = () => {
    setLoading(true)
    getSkills()
      .then((r) => setSkills(r.skills))
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(refresh, [])

  const handleUninstall = async (name: string) => {
    await uninstallSkill(name)
    refresh()
  }

  return (
    <div>
      <PageHeader title="Skills" description="Installed agent skills" />
      {loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : (
        <div className="space-y-2">
          {skills.map((s) => (
            <div key={s.name} className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800 p-4">
              <div>
                <div className="font-medium text-white">{s.name}</div>
                <div className="text-xs text-slate-400">{s.description}</div>
                <div className="mt-1 text-xs text-slate-500">Source: {s.source} · {s.origin_kind}</div>
              </div>
              <button onClick={() => handleUninstall(s.name)} className="rounded bg-red-800 px-2 py-1 text-xs hover:bg-red-700">
                Uninstall
              </button>
            </div>
          ))}
          {skills.length === 0 && <p className="text-slate-500">No skills installed</p>}
        </div>
      )}
    </div>
  )
}
