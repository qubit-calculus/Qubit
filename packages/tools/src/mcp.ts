/**
 * MCP Tool — Model Context Protocol client integration.
 *
 * Ported from claude-code-main/src/tools/MCPTool/ and picoclaw/pkg/tools/mcp_tool.go.
 * Connects to MCP servers (stdio/SSE/HTTP) and dispatches tool calls through them.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import { spawn, type ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { randomUUID } from 'node:crypto'

// ── Types ──────────────────────────────────────────────────────────────────

export type McpTransport = 'stdio' | 'sse' | 'http'

export interface McpServerConfig {
  name: string
  transport: McpTransport
  command?: string
  args?: string[]
  env?: Record<string, string>
  url?: string
  headers?: Record<string, string>
}

export interface McpToolInfo {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  serverName: string
}

interface McpConnection {
  config: McpServerConfig
  process?: ChildProcess
  ready: boolean
  tools: McpToolInfo[]
  pendingRequests: Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>
  buffer: string
}

// ── MCP Manager ────────────────────────────────────────────────────────────

export class McpManager extends EventEmitter {
  private connections = new Map<string, McpConnection>()

  async connectServer(config: McpServerConfig): Promise<McpToolInfo[]> {
    if (this.connections.has(config.name)) {
      return this.connections.get(config.name)!.tools
    }

    switch (config.transport) {
      case 'stdio':
        return this.connectStdio(config)
      case 'sse':
      case 'http':
        return this.connectHttp(config)
      default:
        throw new Error(`Unsupported MCP transport: ${config.transport}`)
    }
  }

  private async connectStdio(config: McpServerConfig): Promise<McpToolInfo[]> {
    if (!config.command) throw new Error('MCP stdio transport requires command')

    const proc = spawn(config.command, config.args ?? [], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, ...config.env },
    })

    const conn: McpConnection = {
      config,
      process: proc,
      ready: false,
      tools: [],
      pendingRequests: new Map(),
      buffer: '',
    }

    this.connections.set(config.name, conn)

    // Read JSONRPC responses from stdout
    proc.stdout!.on('data', (chunk: Buffer) => {
      conn.buffer += chunk.toString()
      this.processBuffer(conn)
    })

    proc.stderr!.on('data', (chunk: Buffer) => {
      this.emit('log', { server: config.name, level: 'error', message: chunk.toString() })
    })

    proc.on('exit', (code) => {
      this.emit('disconnect', { server: config.name, code })
      this.connections.delete(config.name)
    })

    // Initialize: send initialize request
    await this.sendRequest(conn, 'initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'qubit', version: '0.1.0' },
    })

    // Send initialized notification
    this.sendNotification(conn, 'notifications/initialized', {})

    // List tools
    const toolsResult = await this.sendRequest(conn, 'tools/list', {}) as {
      tools: Array<{ name: string; description: string; inputSchema: Record<string, unknown> }>
    }

    conn.tools = (toolsResult.tools ?? []).map((t) => ({
      name: t.name,
      description: t.description ?? '',
      inputSchema: t.inputSchema ?? {},
      serverName: config.name,
    }))

    conn.ready = true
    return conn.tools
  }

  private async connectHttp(config: McpServerConfig): Promise<McpToolInfo[]> {
    if (!config.url) throw new Error('MCP HTTP/SSE transport requires url')

    const conn: McpConnection = {
      config,
      ready: false,
      tools: [],
      pendingRequests: new Map(),
      buffer: '',
    }

    this.connections.set(config.name, conn)

    // Initialize
    await this.sendHttpRequest(conn, 'initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'qubit', version: '0.1.0' },
    })

    // List tools
    const toolsResult = await this.sendHttpRequest(conn, 'tools/list', {}) as {
      tools: Array<{ name: string; description: string; inputSchema: Record<string, unknown> }>
    }

    conn.tools = (toolsResult.tools ?? []).map((t) => ({
      name: t.name,
      description: t.description ?? '',
      inputSchema: t.inputSchema ?? {},
      serverName: config.name,
    }))

    conn.ready = true
    return conn.tools
  }

  async callTool(serverName: string, toolName: string, args: Record<string, unknown>): Promise<unknown> {
    const conn = this.connections.get(serverName)
    if (!conn?.ready) throw new Error(`MCP server '${serverName}' not connected`)

    if (conn.config.transport === 'stdio') {
      return this.sendRequest(conn, 'tools/call', { name: toolName, arguments: args })
    }
    return this.sendHttpRequest(conn, 'tools/call', { name: toolName, arguments: args })
  }

  listAllTools(): McpToolInfo[] {
    const tools: McpToolInfo[] = []
    for (const conn of this.connections.values()) {
      tools.push(...conn.tools)
    }
    return tools
  }

  async disconnectServer(name: string): Promise<void> {
    const conn = this.connections.get(name)
    if (!conn) return
    conn.process?.kill()
    this.connections.delete(name)
  }

  async disconnectAll(): Promise<void> {
    for (const name of [...this.connections.keys()]) {
      await this.disconnectServer(name)
    }
  }

  // ── JSONRPC helpers ────────────────────────────────────────────────────

  private sendRequest(conn: McpConnection, method: string, params: unknown): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const id = randomUUID()
      conn.pendingRequests.set(id, { resolve, reject })

      const msg = JSON.stringify({ jsonrpc: '2.0', id, method, params })
      conn.process!.stdin!.write(msg + '\n')

      // Timeout
      setTimeout(() => {
        if (conn.pendingRequests.has(id)) {
          conn.pendingRequests.delete(id)
          reject(new Error(`MCP request timed out: ${method}`))
        }
      }, 30_000)
    })
  }

  private sendNotification(conn: McpConnection, method: string, params: unknown): void {
    const msg = JSON.stringify({ jsonrpc: '2.0', method, params })
    conn.process!.stdin!.write(msg + '\n')
  }

  private processBuffer(conn: McpConnection): void {
    const lines = conn.buffer.split('\n')
    conn.buffer = lines.pop() ?? ''

    for (const line of lines) {
      if (!line.trim()) continue
      try {
        const msg = JSON.parse(line) as { id?: string; result?: unknown; error?: { message: string } }
        if (msg.id && conn.pendingRequests.has(msg.id)) {
          const { resolve, reject } = conn.pendingRequests.get(msg.id)!
          conn.pendingRequests.delete(msg.id)
          if (msg.error) {
            reject(new Error(msg.error.message))
          } else {
            resolve(msg.result)
          }
        }
      } catch {
        // ignore malformed lines
      }
    }
  }

  private async sendHttpRequest(conn: McpConnection, method: string, params: unknown): Promise<unknown> {
    const id = randomUUID()
    const body = JSON.stringify({ jsonrpc: '2.0', id, method, params })
    const resp = await fetch(conn.config.url!, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...conn.config.headers,
      },
      body,
    })
    if (!resp.ok) throw new Error(`MCP HTTP error: ${resp.status}`)
    const result = await resp.json() as { result?: unknown; error?: { message: string } }
    if (result.error) throw new Error(result.error.message)
    return result.result
  }
}

// ── MCP Tool ───────────────────────────────────────────────────────────────

const mcpSchema = z.object({
  server_name: z.string().describe('Name of the MCP server'),
  tool_name: z.string().describe('Name of the tool to call'),
  arguments: z.record(z.unknown()).optional().default({}).describe('Tool arguments'),
})

let _mcpManager: McpManager | null = null
export function getMcpManager(): McpManager {
  if (!_mcpManager) _mcpManager = new McpManager()
  return _mcpManager
}

export class McpTool extends BaseTool<typeof mcpSchema> {
  readonly name = 'mcp'
  readonly description = `Call a tool on a connected MCP (Model Context Protocol) server.
MCP servers provide additional tools and resources. Use this to dispatch
tool calls to external MCP servers.`
  readonly inputSchema = mcpSchema
  readonly permission = 'default' as const

  async execute(
    input: z.infer<typeof mcpSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    this.reportProgress(`MCP: ${input.server_name}/${input.tool_name}`)
    try {
      const mgr = getMcpManager()
      const result = await mgr.callTool(input.server_name, input.tool_name, input.arguments)

      // Format MCP result
      const content = result as { content?: Array<{ type: string; text?: string }> }
      if (content?.content && Array.isArray(content.content)) {
        const texts = content.content
          .filter((c) => c.type === 'text' && c.text)
          .map((c) => c.text!)
        return this.ok(texts.join('\n') || JSON.stringify(result))
      }

      return this.ok(typeof result === 'string' ? result : JSON.stringify(result, null, 2))
    } catch (err) {
      return this.err(`MCP call failed: ${String(err)}`)
    }
  }
}
