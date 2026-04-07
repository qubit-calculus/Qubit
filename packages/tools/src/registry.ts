/**
 * Registry Tool — List, search, and toggle available tools at runtime.
 *
 * Provides introspection into the tool registry so agents can discover
 * what tools are available and manage their active toolset.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

// ── Tool Info ──────────────────────────────────────────────────────────────

export interface ToolInfo {
  name: string
  description: string
  permission: string
  readonly: boolean
  enabled: boolean
}

// ── Tool Registry Interface ────────────────────────────────────────────────

export interface ToolRegistryProvider {
  listTools(): ToolInfo[]
  enableTool(name: string): boolean
  disableTool(name: string): boolean
  isEnabled(name: string): boolean
}

// ── Default Registry (static, for bootstrapping) ──────────────────────────

class DefaultRegistry implements ToolRegistryProvider {
  private tools = new Map<string, ToolInfo>()
  private disabled = new Set<string>()

  register(tool: ToolInfo): void {
    this.tools.set(tool.name, tool)
  }

  listTools(): ToolInfo[] {
    return [...this.tools.values()].map((t) => ({
      ...t,
      enabled: !this.disabled.has(t.name),
    }))
  }

  enableTool(name: string): boolean {
    if (!this.tools.has(name)) return false
    this.disabled.delete(name)
    return true
  }

  disableTool(name: string): boolean {
    if (!this.tools.has(name)) return false
    this.disabled.add(name)
    return true
  }

  isEnabled(name: string): boolean {
    return this.tools.has(name) && !this.disabled.has(name)
  }
}

const _defaultRegistry = new DefaultRegistry()
export function getDefaultRegistry(): DefaultRegistry {
  return _defaultRegistry
}

// ── Registry Tool ──────────────────────────────────────────────────────────

const registrySchema = z.object({
  action: z.enum(['list', 'search', 'enable', 'disable', 'info']).describe('Action to perform'),
  name: z.string().optional().describe('Tool name (for enable/disable/info)'),
  query: z.string().optional().describe('Search query (for search)'),
  show_disabled: z.boolean().optional().default(false).describe('Include disabled tools in list'),
})

export class RegistryTool extends BaseTool<typeof registrySchema> {
  readonly name = 'registry'
  readonly description = `Manage the tool registry. List, search, enable, or disable tools at runtime.

Actions:
- list: Show all available tools
- search: Search tools by name or description
- enable: Re-enable a disabled tool
- disable: Disable a tool (it won't be offered to the model)
- info: Show detailed info about a specific tool`
  readonly inputSchema = registrySchema
  readonly permission = 'default' as const
  readonly readonly = true

  private provider: ToolRegistryProvider = _defaultRegistry

  setProvider(provider: ToolRegistryProvider): void {
    this.provider = provider
  }

  async execute(
    input: z.infer<typeof registrySchema>,
    _context: ToolExecutionContext,
  ): Promise<ToolResult> {
    switch (input.action) {
      case 'list': {
        const tools = this.provider.listTools()
        const filtered = input.show_disabled ? tools : tools.filter((t) => t.enabled)
        if (filtered.length === 0) return this.ok('No tools available.')
        const lines = filtered.map((t) => {
          const icon = t.enabled ? '✓' : '✗'
          return `[${icon}] ${t.name} (${t.permission}) — ${t.description.split('\n')[0]}`
        })
        return this.ok(`${filtered.length} tools:\n${lines.join('\n')}`)
      }

      case 'search': {
        const q = (input.query ?? input.name ?? '').toLowerCase()
        if (!q) return this.err('search requires a query')
        const tools = this.provider.listTools()
        const matches = tools.filter((t) =>
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
        )
        if (matches.length === 0) return this.ok(`No tools matching "${q}"`)
        const lines = matches.map((t) =>
          `• ${t.name}: ${t.description.split('\n')[0]}`
        )
        return this.ok(lines.join('\n'))
      }

      case 'enable': {
        if (!input.name) return this.err('enable requires a tool name')
        if (this.provider.enableTool(input.name)) {
          return this.ok(`Tool '${input.name}' enabled.`)
        }
        return this.err(`Tool '${input.name}' not found`)
      }

      case 'disable': {
        if (!input.name) return this.err('disable requires a tool name')
        if (this.provider.disableTool(input.name)) {
          return this.ok(`Tool '${input.name}' disabled.`)
        }
        return this.err(`Tool '${input.name}' not found`)
      }

      case 'info': {
        if (!input.name) return this.err('info requires a tool name')
        const tools = this.provider.listTools()
        const tool = tools.find((t) => t.name === input.name)
        if (!tool) return this.err(`Tool '${input.name}' not found`)
        return this.ok(JSON.stringify(tool, null, 2))
      }

      default:
        return this.err(`Unknown action: ${input.action}`)
    }
  }
}
