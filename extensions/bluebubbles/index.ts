/**
 * BlueBubbles — BlueBubbles iMessage bridge
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const bluebubblesPlugin: ChannelPlugin = {
  id: 'bluebubbles',
  label: 'BlueBubbles',
}

export default defineChannelPluginEntry({
  id: 'bluebubbles',
  name: 'BlueBubbles',
  description: 'BlueBubbles iMessage bridge',
  plugin: bluebubblesPlugin,
})
