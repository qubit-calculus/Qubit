/**
 * Nostr — Nostr protocol channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const nostrPlugin: ChannelPlugin = {
  id: 'nostr',
  label: 'Nostr',
}

export default defineChannelPluginEntry({
  id: 'nostr',
  name: 'Nostr',
  description: 'Nostr protocol channel',
  plugin: nostrPlugin,
})
