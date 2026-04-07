/**
 * Google Chat — Google Chat channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const googlechatPlugin: ChannelPlugin = {
  id: 'googlechat',
  label: 'Google Chat',
}

export default defineChannelPluginEntry({
  id: 'googlechat',
  name: 'Google Chat',
  description: 'Google Chat channel',
  plugin: googlechatPlugin,
})
