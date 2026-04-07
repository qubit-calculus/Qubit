/**
 * Signal — Signal messenger channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const signalPlugin: ChannelPlugin = {
  id: 'signal',
  label: 'Signal',
}

export default defineChannelPluginEntry({
  id: 'signal',
  name: 'Signal',
  description: 'Signal messenger channel',
  plugin: signalPlugin,
})
