/**
 * Home Assistant Tool — Smart home device control (stub).
 *
 * Transcribed from srcodes/hermes-agent/tools/homeassistant_tool.py.
 * Provides entity listing, state queries, and service calls via HA REST API.
 *
 * TODO: Implement full REST API client with entity filtering and area support.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

// ── Constants (from homeassistant_tool.py) ─────────────────────────────────

/** Domains blocked for security — arbitrary code/command execution risk. */
const BLOCKED_DOMAINS = new Set([
  'shell_command', 'command_line', 'python_script',
  'pyscript', 'hassio', 'rest_command',
])

const ENTITY_ID_RE = /^[a-z_][a-z0-9_]*\.[a-z0-9_]+$/

// ── Schema ─────────────────────────────────────────────────────────────────

const haSchema = z.object({
  action: z.enum(['list_entities', 'get_state', 'list_services', 'call_service'])
    .describe('HA action to perform'),
  entity_id: z.string().optional().describe('Entity ID (e.g., light.living_room)'),
  domain: z.string().optional().describe('Filter by domain (e.g., light, switch, sensor)'),
  area: z.string().optional().describe('Filter by area name'),
  service: z.string().optional().describe('Service to call (e.g., turn_on, turn_off)'),
  service_data: z.record(z.unknown()).optional().describe('Additional service data'),
})

// ── Home Assistant Tool ────────────────────────────────────────────────────

export class HomeAssistantTool extends BaseTool<typeof haSchema> {
  readonly name = 'home_assistant'
  readonly description = `Control smart home devices via Home Assistant REST API.

Actions:
- list_entities: List entities, optionally filtered by domain or area
- get_state: Get detailed state of a specific entity
- list_services: List available services per domain
- call_service: Call a HA service (turn_on, turn_off, set_temperature, etc.)

Requires HASS_URL and HASS_TOKEN environment variables.
Blocked domains: shell_command, command_line, python_script, hassio, rest_command.`
  readonly inputSchema = haSchema
  readonly permission = 'default' as const

  /** Hook for HA REST API calls — wired by CLI/gateway. */
  onHaRequest?: (opts: {
    method: string
    path: string
    body?: unknown
    hassUrl: string
    hassToken: string
  }) => Promise<unknown>

  async execute(
    input: z.infer<typeof haSchema>,
    _context: ToolExecutionContext,
  ): Promise<ToolResult> {
    const hassUrl = process.env['HASS_URL'] ?? 'http://homeassistant.local:8123'
    const hassToken = process.env['HASS_TOKEN'] ?? ''
    if (!hassToken) return this.err('HASS_TOKEN not set')

    if (!this.onHaRequest) {
      return this.err('Home Assistant backend not configured. Wire onHaRequest in CLI/gateway.')
    }

    // Security: block dangerous service domains
    if (input.action === 'call_service' && input.domain) {
      if (BLOCKED_DOMAINS.has(input.domain)) {
        return this.err(`Domain '${input.domain}' is blocked for security.`)
      }
    }

    // Validate entity_id format when provided
    if (input.entity_id && !ENTITY_ID_RE.test(input.entity_id)) {
      return this.err(`Invalid entity_id format: ${input.entity_id}`)
    }

    this.reportProgress(`HA: ${input.action}`)

    try {
      // TODO: Implement full action dispatch
      return this.err(`Action '${input.action}' not yet implemented.`)
    } catch (err) {
      return this.err(`Home Assistant error: ${String(err)}`)
    }
  }
}
