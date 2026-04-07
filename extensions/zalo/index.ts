/**
 * Zalo OA — Zalo Official Account channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const zaloPlugin: ChannelPlugin = {
  id: 'zalo',
  label: 'Zalo OA',
}

export default defineChannelPluginEntry({
  id: 'zalo',
  name: 'Zalo OA',
  description: 'Zalo Official Account channel',
  plugin: zaloPlugin,
})
