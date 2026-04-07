/**
 * Matrix — Matrix/Element channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const matrixPlugin: ChannelPlugin = {
  id: 'matrix',
  label: 'Matrix',
}

export default defineChannelPluginEntry({
  id: 'matrix',
  name: 'Matrix',
  description: 'Matrix/Element channel',
  plugin: matrixPlugin,
})
