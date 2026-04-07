/**
 * DuckDuckGo — DuckDuckGo web search provider
 * Stub entry point. Implementation pending.
 */
import { definePluginEntry } from '@qubit/core/plugin-sdk'

export default definePluginEntry({
  id: 'duckduckgo',
  name: 'DuckDuckGo',
  description: 'DuckDuckGo web search provider',
  kind: 'search',
  register(_api) {
    // TODO: Port from srcodes/openclaw/extensions/duckduckgo/
  },
})
