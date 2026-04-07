/**
 * SearXNG — Self-hosted SearXNG metasearch
 * Stub entry point. Implementation pending.
 */
import { definePluginEntry } from '@qubit/core/plugin-sdk'

export default definePluginEntry({
  id: 'searxng',
  name: 'SearXNG',
  description: 'Self-hosted SearXNG metasearch',
  kind: 'search',
  register(_api) {
    // TODO: Port from srcodes/openclaw/extensions/searxng/
  },
})
