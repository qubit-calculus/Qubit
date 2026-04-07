/**
 * Mattermost — Mattermost channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const mattermostPlugin: ChannelPlugin = {
  id: 'mattermost',
  label: 'Mattermost',
}

export default defineChannelPluginEntry({
  id: 'mattermost',
  name: 'Mattermost',
  description: 'Mattermost channel',
  plugin: mattermostPlugin,
})
