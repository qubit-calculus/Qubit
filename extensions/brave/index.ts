/**
 * Brave Search — Brave web search provider
 * Stub entry point. Implementation pending.
 */
import { definePluginEntry } from '@qubit/core/plugin-sdk'

export default definePluginEntry({
  id: 'brave',
  name: 'Brave Search',
  description: 'Brave web search provider',
  kind: 'search',
  register(_api) {
    // TODO: Port from srcodes/openclaw/extensions/brave/
  },
})
