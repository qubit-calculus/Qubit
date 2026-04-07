/**
 * LiteLLM Provider — LiteLLM proxy gateway
 * Stub entry point. Implementation pending.
 */
import { definePluginEntry } from '@qubit/core/plugin-sdk'

export default definePluginEntry({
  id: 'litellm',
  name: 'LiteLLM Provider',
  description: 'LiteLLM proxy gateway',
  register(_api) {
    // TODO: Port from srcodes/openclaw/extensions/litellm/
  },
})
