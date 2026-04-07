/**
 * Memory LanceDB — LanceDB vector memory backend
 * Stub entry point. Implementation pending.
 */
import { definePluginEntry } from '@qubit/core/plugin-sdk'

export default definePluginEntry({
  id: 'memory-lancedb',
  name: 'Memory LanceDB',
  description: 'LanceDB vector memory backend',
  kind: 'memory',
  register(_api) {
    // TODO: Port from srcodes/openclaw/extensions/memory-lancedb/
  },
})
