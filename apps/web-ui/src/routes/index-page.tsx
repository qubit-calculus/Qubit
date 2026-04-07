/**
 * Dashboard home — gateway status + recent sessions
 * Ported from srcodes/picoclaw/web/frontend/src/routes/index.tsx
 */

import { useEffect, useState } from 'react'
import { useAtomValue } from 'jotai'
import { PageHeader } from '@/components/page-header'
import { gatewayAtom, type GatewayState } from '@/store/gateway'
import { startGateway, stopGateway } from '@/api/gateway'
import { getSessions, type SessionSummary } from '@/api/sessions'
import { getSystemVersion, type SystemVersionInfo } from '@/api/system'

const STATUS_COLORS: Record<GatewayState, string> = {
  running: 'bg-green-500',
  starting: 'bg-yellow-500',
  restarting: 'bg-yellow-500',
  stopping: 'bg-yellow-500',
  stopped: 'bg-slate-500',
  error: 'bg-red-500',
  unknown: 'bg-slate-600',
}

export function IndexPage() {
  const gw = useAtomValue(gatewayAtom)
  const [sessions, setSessions] = useState<SessionSummary[]>([])
  const [version, setVersion] = useState<SystemVersionInfo | null>(null)

  useEffect(() => {
    getSessions(0, 5).then(setSessions).catch(() => {})
    getSystemVersion().then(setVersion).catch(() => {})
  }, [])

  return (
    <div>
      <PageHeader title="Dashboard" description="Qubit fleet management" />

      <div className="grid gap-4 md:grid-cols-3">
        {/* Gateway status */}
        <div className="rounded-lg border border-slate-700 bg-slate-800 p-4">
          <h3 className="mb-2 text-sm font-medium text-slate-400">Gateway</h3>
          <div className="flex items-center gap-2">
            <span className={`inline-block h-3 w-3 rounded-full ${STATUS_COLORS[gw.status]}`} />
            <span className="font-semibold capitalize">{gw.status}</span>
          </div>
          <div className="mt-3 flex gap-2">
            {gw.canStart && (
              <button onClick={() => startGateway()} className="rounded bg-indigo-600 px-3 py-1 text-sm hover:bg-indigo-500">
                Start
              </button>
            )}
            {gw.status === 'running' && (
              <button onClick={() => stopGateway()} className="rounded bg-red-600 px-3 py-1 text-sm hover:bg-red-500">
                Stop
              </button>
            )}
          </div>
        </div>

        {/* Version info */}
        <div className="rounded-lg border border-slate-700 bg-slate-800 p-4">
          <h3 className="mb-2 text-sm font-medium text-slate-400">System</h3>
          {version ? (
            <div className="space-y-1 text-sm">
              <div>Version: <span className="font-mono text-white">{version.version}</span></div>
              <div>Runtime: <span className="font-mono text-white">{version.runtime}</span></div>
            </div>
          ) : (
            <span className="text-sm text-slate-500">Loading...</span>
          )}
        </div>

        {/* Sessions summary */}
        <div className="rounded-lg border border-slate-700 bg-slate-800 p-4">
          <h3 className="mb-2 text-sm font-medium text-slate-400">Recent Sessions</h3>
          {sessions.length > 0 ? (
            <ul className="space-y-1 text-sm">
              {sessions.map((s) => (
                <li key={s.id} className="truncate text-slate-300">{s.title}</li>
              ))}
            </ul>
          ) : (
            <span className="text-sm text-slate-500">No sessions yet</span>
          )}
        </div>
      </div>
    </div>
  )
}
