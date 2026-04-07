/**
 * Diagnostics OTel — OpenTelemetry diagnostics
 * Stub entry point. Implementation pending.
 */
import { definePluginEntry } from '@qubit/core/plugin-sdk'

export default definePluginEntry({
  id: 'diagnostics-otel',
  name: 'Diagnostics OTel',
  description: 'OpenTelemetry diagnostics',
  kind: 'infra',
  register(_api) {
    // TODO: Port from srcodes/openclaw/extensions/diagnostics-otel/
  },
})
