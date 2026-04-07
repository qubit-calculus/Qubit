/**
 * QQ Bot — QQ Bot channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const qqbotPlugin: ChannelPlugin = {
  id: 'qqbot',
  label: 'QQ Bot',
}

export default defineChannelPluginEntry({
  id: 'qqbot',
  name: 'QQ Bot',
  description: 'QQ Bot channel',
  plugin: qqbotPlugin,
})
