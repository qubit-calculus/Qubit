import { readFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { homedir } from 'node:os'
import { existsSync } from 'node:fs'

// ─── Qubit Context ────────────────────────────────────────────────────────────
// Collects workspace context injected into every system prompt.
// Modeled after claude-code-main/src/context.ts

export interface QubitContext {
  workspaceRoot: string
  agentsContent?: string    // AGENTS.md
  soulContent?: string      // SOUL.md
  memoryContent?: string    // MEMORY.md
  userContent?: string      // USER.md
  toolsContent?: string     // TOOLS.md
  platform: string
  qubitVersion: string
}

/** Read context files from the workspace and ~/.qubit/ */
export async function collectContext(workspaceRoot: string): Promise<QubitContext> {
  const qubitDir = join(homedir(), '.qubit')
  const ctx: QubitContext = {
    workspaceRoot,
    platform: process.platform,
    qubitVersion: '0.1.0',
  }

  const tryRead = async (p: string): Promise<string | undefined> => {
    try {
      if (existsSync(p)) return await readFile(p, 'utf-8')
    } catch {
      // ignore
    }
    return undefined
  }

  ctx.agentsContent = await tryRead(resolve(workspaceRoot, 'AGENTS.md'))
    ?? await tryRead(join(qubitDir, 'workspace', 'AGENTS.md'))

  ctx.soulContent = await tryRead(resolve(workspaceRoot, 'SOUL.md'))
    ?? await tryRead(join(qubitDir, 'workspace', 'SOUL.md'))

  ctx.memoryContent = await tryRead(join(qubitDir, 'MEMORY.md'))
  ctx.userContent = await tryRead(join(qubitDir, 'USER.md'))
  ctx.toolsContent = await tryRead(resolve(workspaceRoot, 'TOOLS.md'))

  return ctx
}

/** Build the system prompt from context */
export function buildSystemPrompt(ctx: QubitContext, extra?: string): string {
  const parts: string[] = [
    `You are Qubit, a powerful personal AI agent.`,
    `Platform: ${ctx.platform}`,
    `Workspace: ${ctx.workspaceRoot}`,
  ]

  if (ctx.agentsContent) parts.push(`\n# Workspace Instructions\n${ctx.agentsContent}`)
  if (ctx.soulContent) parts.push(`\n# Persona\n${ctx.soulContent}`)
  if (ctx.memoryContent) parts.push(`\n# Memory\n${ctx.memoryContent}`)
  if (ctx.userContent) parts.push(`\n# User Profile\n${ctx.userContent}`)
  if (ctx.toolsContent) parts.push(`\n# Tool Notes\n${ctx.toolsContent}`)
  if (extra) parts.push(`\n${extra}`)

  return parts.join('\n')
}
