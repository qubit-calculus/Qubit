/**
 * Channels list page
 * Ported from srcodes/picoclaw/web/frontend/src/routes/channels/route.tsx
 */

import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { getChannelsCatalog, type SupportedChannel } from '@/api/channels'

export function ChannelsPage() {
  const [channels, setChannels] = useState<SupportedChannel[]>([])

  useEffect(() => {
    getChannelsCatalog()
      .then((r) => setChannels(r.channels))
      .catch(() => {})
  }, [])

  return (
    <div>
      <PageHeader title="Channels" description="Configure messaging platform integrations" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {channels.map((ch) => (
          <a
            key={ch.name}
            href={`/channels/${ch.name}`}
            className="rounded-lg border border-slate-700 bg-slate-800 p-4 transition hover:border-indigo-500"
          >
            <div className="font-medium text-white">{ch.display_name ?? ch.name}</div>
            <div className="mt-1 text-xs text-slate-400">Config key: {ch.config_key}</div>
          </a>
        ))}
      </div>
    </div>
  )
}
