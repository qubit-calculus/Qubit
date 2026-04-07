/**
 * Delegation Tool — Sub-agent task delegation with isolated contexts.
 *
 * Transcribed from srcodes/hermes-agent/tools/delegate_tool.py.
 * Spawns child agents with restricted toolsets, fresh conversations,
 * and independent budgets. Supports single and batch (parallel) modes.
 *
 * NOTE: The existing AgentTool (packages/tools/src/agent.ts) handles
 * basic sub-agent spawning. This tool adds Hermes-style batch delegation,
 * child system prompt construction, and tool-trace reporting.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

// ── Constants (from delegate_tool.py) ──────────────────────────────────────

/** Tools children must never access (from DELEGATE_BLOCKED_TOOLS). */
const BLOCKED_TOOLS = new Set([
  'delegate_task', 'clarify', 'memory', 'send_message', 'execute_code',
])

const MAX_CONCURRENT_CHILDREN = 3
const MAX_DEPTH = 2
const DEFAULT_MAX_ITERATIONS = 50
const DEFAULT_TOOLSETS = ['terminal', 'file', 'web']

// ── Types ──────────────────────────────────────────────────────────────────

export interface DelegationTask {
  goal: string
  context?: string
  toolsets?: string[]
}

export interface DelegationResult {
  taskIndex: number
  status: 'completed' | 'failed' | 'interrupted' | 'error'
  summary: string | null
  error?: string
  durationSeconds: number
  tokens: { input: number; output: number }
}

// ── Schema ─────────────────────────────────────────────────────────────────

const delegationSchema = z.object({
  goal: z.string().optional().describe(
    'What the subagent should accomplish. Be specific and self-contained.',
  ),
  context: z.string().optional().describe(
    'Background info: file paths, error messages, constraints.',
  ),
  toolsets: z.array(z.string()).optional().describe(
    'Toolsets to enable. Default: inherits parent toolsets.',
  ),
  tasks: z.array(z.object({
    goal: z.string(),
    context: z.string().optional(),
    toolsets: z.array(z.string()).optional(),
  })).max(MAX_CONCURRENT_CHILDREN).optional().describe(
    'Batch mode: up to 3 tasks to run in parallel.',
  ),
  max_iterations: z.number().optional().describe(
    'Max tool-calling turns per subagent (default: 50).',
  ),
})

// ── Helpers ────────────────────────────────────────────────────────────────

function buildChildPrompt(goal: string, context?: string): string {
  const parts = [
    'You are a focused subagent working on a specific delegated task.',
    '',
    `YOUR TASK:\n${goal}`,
  ]
  if (context?.trim()) {
    parts.push(`\nCONTEXT:\n${context}`)
  }
  parts.push(
    '\nComplete this task using the tools available to you. ' +
    'When finished, provide a clear, concise summary of:\n' +
    '- What you did\n' +
    '- What you found or accomplished\n' +
    '- Any files you created or modified\n' +
    '- Any issues encountered',
  )
  return parts.join('\n')
}

function stripBlockedToolsets(toolsets: string[]): string[] {
  const blocked = new Set(['delegation', 'clarify', 'memory', 'code_execution'])
  return toolsets.filter((t) => !blocked.has(t))
}

// ── Delegation Tool ────────────────────────────────────────────────────────

export class DelegationTool extends BaseTool<typeof delegationSchema> {
  readonly name = 'delegate_task'
  readonly description = `Spawn subagents to work on tasks in isolated contexts.
Each subagent gets its own conversation, toolset, and iteration budget.
Only the final summary is returned to your context.

Two modes:
1. Single task: provide 'goal' (+ optional context, toolsets)
2. Batch (parallel): provide 'tasks' array (up to 3)

Subagents CANNOT call: delegate_task, clarify, memory, send_message, execute_code.
Pass all relevant info via context — subagents have no memory of your conversation.`
  readonly inputSchema = delegationSchema
  readonly permission = 'default' as const

  /**
   * Hook for running a delegated child agent — wired by CLI/gateway.
   */
  onRunChild?: (opts: {
    goal: string
    systemPrompt: string
    toolsets: string[]
    maxIterations: number
    parentContext: ToolExecutionContext
    taskIndex: number
    signal?: AbortSignal
  }) => Promise<DelegationResult>

  async execute(
    input: z.infer<typeof delegationSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    // Depth check (from hermes _delegate_depth)
    const depth = ((context as any)._delegateDepth as number | undefined) ?? 0
    if (depth >= MAX_DEPTH) {
      return this.err(`Delegation depth limit (${MAX_DEPTH}) reached.`)
    }

    if (!this.onRunChild) {
      return this.err('Delegation backend not configured. Wire onRunChild in CLI/gateway.')
    }

    // Normalize to task list
    let taskList: DelegationTask[]
    if (input.tasks?.length) {
      taskList = input.tasks.slice(0, MAX_CONCURRENT_CHILDREN)
    } else if (input.goal?.trim()) {
      taskList = [{ goal: input.goal, context: input.context, toolsets: input.toolsets }]
    } else {
      return this.err("Provide either 'goal' (single) or 'tasks' (batch).")
    }

    for (let i = 0; i < taskList.length; i++) {
      if (!taskList[i].goal.trim()) return this.err(`Task ${i} is missing a goal.`)
    }

    const maxIterations = input.max_iterations ?? DEFAULT_MAX_ITERATIONS

    this.reportProgress(
      taskList.length === 1
        ? `Delegating: ${taskList[0].goal.slice(0, 50)}`
        : `Delegating ${taskList.length} tasks in parallel`,
    )

    const startTime = Date.now()
    const childContext = { ...context, _delegateDepth: depth + 1 } as any

    // Run tasks (parallel for batch, single otherwise)
    const results: DelegationResult[] = await Promise.all(
      taskList.map((task, i) => {
        const toolsets = stripBlockedToolsets(task.toolsets ?? input.toolsets ?? DEFAULT_TOOLSETS)
        return this.onRunChild!({
          goal: task.goal,
          systemPrompt: buildChildPrompt(task.goal, task.context),
          toolsets,
          maxIterations,
          parentContext: childContext,
          taskIndex: i,
          signal: context.signal,
        })
      }),
    )

    const totalDuration = ((Date.now() - startTime) / 1000).toFixed(1)

    // Format results
    const lines = results.map((r, i) => {
      const icon = r.status === 'completed' ? '[ok]' : '[fail]'
      const label = taskList[i].goal.slice(0, 60)
      const summary = r.summary ?? r.error ?? 'No output'
      return `${icon} Task ${i + 1}: ${label}\n${summary}`
    })

    return this.ok(`${lines.join('\n\n')}\n\nTotal: ${totalDuration}s`)
  }
}
