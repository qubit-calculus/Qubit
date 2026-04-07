/**
 * Gateway logs page
 * Ported from srcodes/picoclaw/web/frontend/src/routes/logs.tsx
 */

import { useEffect, useRef, useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { getGatewayLogs, clearGatewayLogs } from '@/api/gateway'

export function LogsPage() {
  const [logs, setLogs] = useState<string[]>([])
  const [runId, setRunId] = useState(0)
  const containerRef = useRef<HTMLPreElement>(null)
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fetchLogs = async () => {
    try {
      const r = await getGatewayLogs({ log_offset: logs.length, log_run_id: runId })
      if (r.log_run_id !== undefined && r.log_run_id !== runId) {
        setRunId(r.log_run_id)
        setLogs(r.logs ?? [])
      } else if (r.logs?.length) {
        setLogs((prev) => [...prev, ...(r.logs ?? [])])
      }
    } catch { /* offline */ }
  }

  useEffect(() => {
    fetchLogs()
    const tick = () => { fetchLogs(); pollRef.current = setTimeout(tick, 2000) }
    pollRef.current = setTimeout(tick, 2000)
    return () => { if (pollRef.current) clearTimeout(pollRef.current) }
  }, [])

  useEffect(() => {
    containerRef.current?.scrollTo(0, containerRef.current.scrollHeight)
  }, [logs])

  const handleClear = async () => {
    await clearGatewayLogs()
    setLogs([])
  }

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Logs"
        description="Gateway process output"
        actions={
          <button onClick={handleClear} className="rounded bg-slate-700 px-3 py-1.5 text-sm hover:bg-slate-600">
            Clear
          </button>
        }
      />
      <pre
        ref={containerRef}
        className="flex-1 overflow-auto rounded-lg border border-slate-700 bg-slate-900 p-4 font-mono text-xs text-slate-300"
      >
        {logs.length > 0 ? logs.join('\n') : 'No logs available'}
      </pre>
    </div>
  )
}
