/**
 * MS Teams — Microsoft Teams channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const msteamsPlugin: ChannelPlugin = {
  id: 'msteams',
  label: 'MS Teams',
}

export default defineChannelPluginEntry({
  id: 'msteams',
  name: 'MS Teams',
  description: 'Microsoft Teams channel',
  plugin: msteamsPlugin,
})
