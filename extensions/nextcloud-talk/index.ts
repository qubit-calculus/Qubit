/**
 * Nextcloud Talk — Nextcloud Talk channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const nextcloudTalkPlugin: ChannelPlugin = {
  id: 'nextcloud-talk',
  label: 'Nextcloud Talk',
}

export default defineChannelPluginEntry({
  id: 'nextcloud-talk',
  name: 'Nextcloud Talk',
  description: 'Nextcloud Talk channel',
  plugin: nextcloudTalkPlugin,
})
