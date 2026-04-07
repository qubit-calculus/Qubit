/**
 * Agent Tool — Sub-agent spawning with isolated budget.
 *
 * Ported from claude-code-main/src/tools/AgentTool/ and hermes-agent/tools/delegate_tool.py.
 * Spawns child agents with restricted toolsets and independent token budgets.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import { randomUUID } from 'node:crypto'

// ── Types ──────────────────────────────────────────────────────────────────

export interface AgentInstance {
  id: string
  description: string
  prompt: string
  status: 'running' | 'completed' | 'failed' | 'cancelled'
  result?: string
  startedAt: number
  completedAt?: number
  tokensUsed: { input: number; output: number }
  toolCalls: Array<{ tool: string; status: 'ok' | 'error' }>
  parentId?: string
}

// ── Agent Registry ─────────────────────────────────────────────────────────

const MAX_CONCURRENT_AGENTS = 3
const MAX_DEPTH = 2

// Blocked tools in sub-agents (from hermes delegate_tool.py)
const BLOCKED_TOOLS = new Set([
  'agent', 'delegate_task', 'clarify', 'memory',
  'send_message', 'cron',
])

class AgentRegistry {
  private agents = new Map<string, AgentInstance>()
  private depthMap = new Map<string, number>()

  register(agent: AgentInstance, parentId?: string): void {
    this.agents.set(agent.id, agent)
    const parentDepth = parentId ? (this.depthMap.get(parentId) ?? 0) : 0
    this.depthMap.set(agent.id, parentDepth + 1)
  }

  get(id: string): AgentInstance | undefined {
    return this.agents.get(id)
  }

  getDepth(id: string): number {
    return this.depthMap.get(id) ?? 0
  }

  list(): AgentInstance[] {
    return [...this.agents.values()]
  }

  listRunning(): AgentInstance[] {
    return this.list().filter((a) => a.status === 'running')
  }

  update(id: string, updates: Partial<AgentInstance>): void {
    const agent = this.agents.get(id)
    if (agent) Object.assign(agent, updates)
  }
}

const _registry = new AgentRegistry()
export function getAgentRegistry(): AgentRegistry {
  return _registry
}

// ── Agent Tool Schema ──────────────────────────────────────────────────────

const agentSchema = z.object({
  prompt: z.string().describe(
    'A detailed description of the task for the agent to perform. Include all necessary context.'
  ),
  description: z.string().describe('A short (3-5 word) description of the task'),
  model: z.string().optional().describe('Model override (e.g., "sonnet", "haiku", "opus")'),
  allowedTools: z.array(z.string()).optional().describe(
    'Restrict agent to these tools only. By default, inherits parent tools minus blocked ones.'
  ),
})

export class AgentTool extends BaseTool<typeof agentSchema> {
  readonly name = 'agent'
  readonly description = `Spawn a sub-agent to handle a complex, self-contained task.
The agent runs with an isolated token budget and restricted toolset.
Use this for tasks that:
- Need focused, independent execution
- Can be described completely in the prompt
- Don't require interactive user input

The agent inherits available tools but cannot spawn further agents
beyond depth ${MAX_DEPTH}, send messages, or manage cron jobs.`
  readonly inputSchema = agentSchema
  readonly permission = 'default' as const

  /**
   * onRunAgent hook — override this to provide the actual agent loop.
   * By default, returns a placeholder. The CLI or gateway wires in the real QueryEngine.
   */
  onRunAgent?: (opts: {
    agentId: string
    prompt: string
    model?: string
    allowedTools?: string[]
    context: ToolExecutionContext
    onProgress?: (message: string) => void
  }) => Promise<{ result: string; tokensUsed: { input: number; output: number } }>

  async execute(
    input: z.infer<typeof agentSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    const registry = getAgentRegistry()

    // Check depth limit
    const parentId = (context as any)._agentId as string | undefined
    if (parentId) {
      const depth = registry.getDepth(parentId)
      if (depth >= MAX_DEPTH) {
        return this.err(`Agent depth limit (${MAX_DEPTH}) reached. Cannot spawn further sub-agents.`)
      }
    }

    // Check concurrent limit
    if (registry.listRunning().length >= MAX_CONCURRENT_AGENTS) {
      return this.err(
        `Maximum concurrent agents (${MAX_CONCURRENT_AGENTS}) reached. Wait for existing agents to complete.`
      )
    }

    const agentId = randomUUID()
    const agent: AgentInstance = {
      id: agentId,
      description: input.description,
      prompt: input.prompt,
      status: 'running',
      startedAt: Date.now(),
      tokensUsed: { input: 0, output: 0 },
      toolCalls: [],
      parentId,
    }

    registry.register(agent, parentId)
    this.reportProgress(`Spawning agent: ${input.description}`)

    try {
      if (!this.onRunAgent) {
        return this.err(
          'Agent execution not configured. Wire onRunAgent in the CLI or gateway entrypoint.'
        )
      }

      const result = await this.onRunAgent({
        agentId,
        prompt: input.prompt,
        model: input.model,
        allowedTools: input.allowedTools,
        context: { ...context, _agentId: agentId } as any,
        onProgress: (msg) => this.reportProgress(`[${input.description}] ${msg}`),
      })

      registry.update(agentId, {
        status: 'completed',
        result: result.result,
        completedAt: Date.now(),
        tokensUsed: result.tokensUsed,
      })

      return this.ok(result.result)
    } catch (err) {
      registry.update(agentId, {
        status: 'failed',
        result: String(err),
        completedAt: Date.now(),
      })
      return this.err(`Agent failed: ${String(err)}`)
    }
  }
}
