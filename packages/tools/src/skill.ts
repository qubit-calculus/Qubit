/**
 * Skill Tool — Load and execute skills from SKILL.md files.
 *
 * Ported from claude-code-main/src/tools/SkillTool/ and hermes-agent/tools/skills_tools.py.
 * Supports the OpenClaw SKILL.md format with YAML frontmatter + markdown instructions.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import { readFile, readdir, stat } from 'node:fs/promises'
import { join, basename, dirname } from 'node:path'
import { homedir } from 'node:os'
import { existsSync } from 'node:fs'

// ── Types ──────────────────────────────────────────────────────────────────

export interface SkillMetadata {
  name: string
  description: string
  model?: string
  tools?: string[]
  tags?: string[]
  version?: string
  author?: string
}

export interface Skill {
  metadata: SkillMetadata
  instructions: string
  filePath: string
}

// ── Skill Loader ───────────────────────────────────────────────────────────

export async function loadSkill(filePath: string): Promise<Skill> {
  const content = await readFile(filePath, 'utf-8')
  return parseSkillMd(content, filePath)
}

export function parseSkillMd(content: string, filePath: string): Skill {
  // Parse YAML frontmatter
  const fmMatch = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!fmMatch) {
    // No frontmatter — treat entire content as instructions
    return {
      metadata: {
        name: basename(dirname(filePath)),
        description: '',
      },
      instructions: content,
      filePath,
    }
  }

  const yamlLines = fmMatch[1].split('\n')
  const metadata: Record<string, unknown> = {}
  for (const line of yamlLines) {
    const kvMatch = line.match(/^(\w+):\s*(.*)$/)
    if (kvMatch) {
      const key = kvMatch[1]
      let value: unknown = kvMatch[2].trim()
      // Handle arrays: tools: [a, b, c] or - a
      if (typeof value === 'string' && value.startsWith('[') && value.endsWith(']')) {
        value = value.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean)
      }
      metadata[key] = value
    }
  }

  return {
    metadata: {
      name: (metadata.name as string) ?? basename(dirname(filePath)),
      description: (metadata.description as string) ?? '',
      model: metadata.model as string | undefined,
      tools: metadata.tools as string[] | undefined,
      tags: metadata.tags as string[] | undefined,
      version: metadata.version as string | undefined,
      author: metadata.author as string | undefined,
    },
    instructions: fmMatch[2].trim(),
    filePath,
  }
}

// ── Skill Discovery ────────────────────────────────────────────────────────

export async function discoverSkills(searchPaths?: string[]): Promise<Skill[]> {
  const paths = searchPaths ?? [
    join(homedir(), '.qubit', 'workspace', 'skills'),
    join(homedir(), '.qubit', 'skills'),
    join(homedir(), '.agents', 'skills'),
  ]

  const skills: Skill[] = []

  for (const searchPath of paths) {
    if (!existsSync(searchPath)) continue

    try {
      const entries = await readdir(searchPath, { withFileTypes: true })
      for (const entry of entries) {
        if (!entry.isDirectory()) continue
        const skillFile = join(searchPath, entry.name, 'SKILL.md')
        if (existsSync(skillFile)) {
          try {
            skills.push(await loadSkill(skillFile))
          } catch {
            // Skip malformed skills
          }
        }
      }
    } catch {
      // Skip inaccessible paths
    }
  }

  return skills
}

// ── Skill Tool ─────────────────────────────────────────────────────────────

const skillSchema = z.object({
  action: z.enum(['list', 'view', 'search', 'install']).describe('Action to perform'),
  name: z.string().optional().describe('Skill name (for view/install)'),
  query: z.string().optional().describe('Search query'),
})

export class SkillTool extends BaseTool<typeof skillSchema> {
  readonly name = 'skill'
  readonly description = `Manage and discover skills. Skills are SKILL.md files that contain
domain-specific knowledge and instructions.

Actions:
- list: Show all available skills
- view: Show full instructions for a specific skill
- search: Search skills by name or description
- install: Install a skill from ClawHub registry`
  readonly inputSchema = skillSchema
  readonly permission = 'default' as const
  readonly readonly = true

  async execute(
    input: z.infer<typeof skillSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    switch (input.action) {
      case 'list':
        return this.listSkills()
      case 'view':
        return this.viewSkill(input.name)
      case 'search':
        return this.searchSkills(input.query ?? input.name ?? '')
      case 'install':
        return this.err('Skill install not yet implemented. Copy SKILL.md to ~/.qubit/skills/<name>/SKILL.md')
      default:
        return this.err(`Unknown action: ${input.action}`)
    }
  }

  private async listSkills(): Promise<ToolResult> {
    const skills = await discoverSkills()
    if (skills.length === 0) {
      return this.ok('No skills found. Add skills to ~/.qubit/skills/<name>/SKILL.md')
    }
    const lines = skills.map((s) =>
      `• ${s.metadata.name}: ${s.metadata.description || '(no description)'}  [${s.filePath}]`
    )
    return this.ok(`Found ${skills.length} skills:\n${lines.join('\n')}`)
  }

  private async viewSkill(name?: string): Promise<ToolResult> {
    if (!name) return this.err('Provide a skill name to view')
    const skills = await discoverSkills()
    const skill = skills.find((s) =>
      s.metadata.name.toLowerCase() === name.toLowerCase()
    )
    if (!skill) return this.err(`Skill '${name}' not found`)
    return this.ok(
      `# ${skill.metadata.name}\n${skill.metadata.description}\n\n${skill.instructions}`
    )
  }

  private async searchSkills(query: string): Promise<ToolResult> {
    if (!query) return this.listSkills()
    const skills = await discoverSkills()
    const q = query.toLowerCase()
    const matches = skills.filter((s) =>
      s.metadata.name.toLowerCase().includes(q) ||
      s.metadata.description.toLowerCase().includes(q) ||
      s.metadata.tags?.some((t) => t.toLowerCase().includes(q))
    )
    if (matches.length === 0) {
      return this.ok(`No skills matching '${query}'`)
    }
    const lines = matches.map((s) =>
      `• ${s.metadata.name}: ${s.metadata.description || '(no description)'}`
    )
    return this.ok(`Found ${matches.length} skills matching '${query}':\n${lines.join('\n')}`)
  }
}
