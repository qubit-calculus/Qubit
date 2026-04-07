/**
 * Telegram — Telegram messaging channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const telegramPlugin: ChannelPlugin = {
  id: 'telegram',
  label: 'Telegram',
}

export default defineChannelPluginEntry({
  id: 'telegram',
  name: 'Telegram',
  description: 'Telegram messaging channel',
  plugin: telegramPlugin,
})
