/**
 * Tlon — Tlon/Urbit channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const tlonPlugin: ChannelPlugin = {
  id: 'tlon',
  label: 'Tlon',
}

export default defineChannelPluginEntry({
  id: 'tlon',
  name: 'Tlon',
  description: 'Tlon/Urbit channel',
  plugin: tlonPlugin,
})
