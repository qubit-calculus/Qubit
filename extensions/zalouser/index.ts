/**
 * Zalo User — Zalo user-mode channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const zalouserPlugin: ChannelPlugin = {
  id: 'zalouser',
  label: 'Zalo User',
}

export default defineChannelPluginEntry({
  id: 'zalouser',
  name: 'Zalo User',
  description: 'Zalo user-mode channel',
  plugin: zalouserPlugin,
})
