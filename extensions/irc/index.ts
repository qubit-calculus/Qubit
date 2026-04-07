/**
 * IRC — IRC channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const ircPlugin: ChannelPlugin = {
  id: 'irc',
  label: 'IRC',
}

export default defineChannelPluginEntry({
  id: 'irc',
  name: 'IRC',
  description: 'IRC channel',
  plugin: ircPlugin,
})
