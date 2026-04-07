/**
 * Synology Chat — Synology Chat channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const synologyChatPlugin: ChannelPlugin = {
  id: 'synology-chat',
  label: 'Synology Chat',
}

export default defineChannelPluginEntry({
  id: 'synology-chat',
  name: 'Synology Chat',
  description: 'Synology Chat channel',
  plugin: synologyChatPlugin,
})
