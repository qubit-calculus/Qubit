/**
 * WhatsApp — WhatsApp Business API channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const whatsappPlugin: ChannelPlugin = {
  id: 'whatsapp',
  label: 'WhatsApp',
}

export default defineChannelPluginEntry({
  id: 'whatsapp',
  name: 'WhatsApp',
  description: 'WhatsApp Business API channel',
  plugin: whatsappPlugin,
})
