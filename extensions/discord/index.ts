/**
 * Discord — Discord server channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const discordPlugin: ChannelPlugin = {
  id: 'discord',
  label: 'Discord',
}

export default defineChannelPluginEntry({
  id: 'discord',
  name: 'Discord',
  description: 'Discord server channel',
  plugin: discordPlugin,
})
