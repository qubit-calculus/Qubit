/**
 * Twitch — Twitch chat channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const twitchPlugin: ChannelPlugin = {
  id: 'twitch',
  label: 'Twitch',
}

export default defineChannelPluginEntry({
  id: 'twitch',
  name: 'Twitch',
  description: 'Twitch chat channel',
  plugin: twitchPlugin,
})
