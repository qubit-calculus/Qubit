/**
 * LINE — LINE messaging channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const linePlugin: ChannelPlugin = {
  id: 'line',
  label: 'LINE',
}

export default defineChannelPluginEntry({
  id: 'line',
  name: 'LINE',
  description: 'LINE messaging channel',
  plugin: linePlugin,
})
