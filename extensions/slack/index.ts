/**
 * Slack — Slack workspace channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const slackPlugin: ChannelPlugin = {
  id: 'slack',
  label: 'Slack',
}

export default defineChannelPluginEntry({
  id: 'slack',
  name: 'Slack',
  description: 'Slack workspace channel',
  plugin: slackPlugin,
})
