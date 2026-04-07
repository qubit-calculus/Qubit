/**
 * Feishu/Lark — Feishu/Lark channel
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const feishuPlugin: ChannelPlugin = {
  id: 'feishu',
  label: 'Feishu/Lark',
}

export default defineChannelPluginEntry({
  id: 'feishu',
  name: 'Feishu/Lark',
  description: 'Feishu/Lark channel',
  plugin: feishuPlugin,
})
