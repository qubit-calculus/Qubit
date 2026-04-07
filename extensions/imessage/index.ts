/**
 * iMessage — Apple iMessage channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const imessagePlugin: ChannelPlugin = {
  id: 'imessage',
  label: 'iMessage',
}

export default defineChannelPluginEntry({
  id: 'imessage',
  name: 'iMessage',
  description: 'Apple iMessage channel',
  plugin: imessagePlugin,
})
