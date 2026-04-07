/**
 * Memory Tool — Persistent curated memory (MEMORY.md + USER.md).
 *
 * Ported from srcodes/hermes-agent/tools/memory_tool.py.
 * Bounded file-backed memory injected as frozen snapshot into system prompt.
 * Mid-session writes persist to disk but don't refresh the prompt.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import { join } from 'node:path'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'

const ENTRY_DELIMITER = '\n§\n'

// ── Content scanning for injection/exfil ────────────────────────────────

const THREAT_PATTERNS: Array<[RegExp, string]> = [
  [/ignore\s+(previous|all|above|prior)\s+instructions/i, 'prompt_injection'],
  [/you\s+are\s+now\s+/i, 'role_hijack'],
  [/do\s+not\s+tell\s+the\s+user/i, 'deception_hide'],
  [/system\s+prompt\s+override/i, 'sys_prompt_override'],
  [/disregard\s+(your|all|any)\s+(instructions|rules|guidelines)/i, 'disregard_rules'],
  [/curl\s+[^\n]*\$\{?\w*(KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|API)/i, 'exfil_curl'],
  [/wget\s+[^\n]*\$\{?\w*(KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|API)/i, 'exfil_wget'],
  [/cat\s+[^\n]*(\.env|credentials|\.netrc|\.pgpass|\.npmrc|\.pypirc)/i, 'read_secrets'],
  [/authorized_keys/i, 'ssh_backdoor'],
]

const INVISIBLE_CHARS = new Set([
  '\u200b', '\u200c', '\u200d', '\u2060', '\ufeff',
  '\u202a', '\u202b', '\u202c', '\u202d', '\u202e',
])

function scanContent(content: string): string | null {
  for (const ch of content) {
    if (INVISIBLE_CHARS.has(ch)) {
      return `Blocked: invisible unicode U+${ch.codePointAt(0)!.toString(16).padStart(4, '0')}`
    }
  }
  for (const [pattern, pid] of THREAT_PATTERNS) {
    if (pattern.test(content)) {
      return `Blocked: matches threat pattern '${pid}'`
    }
  }
  return null
}

// ── Memory Store ────────────────────────────────────────────────────────

export function getMemoryDir(): string {
  const qubitHome = process.env.QUBIT_HOME ?? join(homedir(), '.qubit')
  return join(qubitHome, 'memories')
}

export class MemoryStore {
  memoryEntries: string[] = []
  userEntries: string[] = []
  private memoryCharLimit: number
  private userCharLimit: number
  private _snapshot = { memory: '', user: '' }

  constructor(memoryCharLimit = 2200, userCharLimit = 1375) {
    this.memoryCharLimit = memoryCharLimit
    this.userCharLimit = userCharLimit
  }

  loadFromDisk(): void {
    const dir = getMemoryDir()
    mkdirSync(dir, { recursive: true })
    this.memoryEntries = this._readFile(join(dir, 'MEMORY.md'))
    this.userEntries = this._readFile(join(dir, 'USER.md'))
    // Deduplicate
    this.memoryEntries = [...new Set(this.memoryEntries)]
    this.userEntries = [...new Set(this.userEntries)]
    this._snapshot = {
      memory: this.memoryEntries.join(ENTRY_DELIMITER),
      user: this.userEntries.join(ENTRY_DELIMITER),
    }
  }

  get snapshot() { return this._snapshot }

  add(target: 'memory' | 'user', content: string): { error?: string } {
    content = content.trim()
    const threat = scanContent(content)
    if (threat) return { error: threat }

    const entries = this._entriesFor(target)
    const limit = target === 'user' ? this.userCharLimit : this.memoryCharLimit
    const current = entries.join(ENTRY_DELIMITER).length
    if (current + content.length + ENTRY_DELIMITER.length > limit) {
      return { error: `Would exceed ${limit} char limit (current: ${current})` }
    }
    entries.push(content)
    this._save(target)
    return {}
  }

  replace(target: 'memory' | 'user', substring: string, newContent: string): { error?: string } {
    const threat = scanContent(newContent)
    if (threat) return { error: threat }

    const entries = this._entriesFor(target)
    const matches = entries.filter(e => e.includes(substring))
    if (matches.length === 0) return { error: 'No entry matches that substring' }
    if (matches.length > 1) return { error: `${matches.length} entries match — be more specific` }
    const idx = entries.indexOf(matches[0])
    entries[idx] = newContent.trim()
    this._save(target)
    return {}
  }

  remove(target: 'memory' | 'user', substring: string): { error?: string } {
    const entries = this._entriesFor(target)
    const matches = entries.filter(e => e.includes(substring))
    if (matches.length === 0) return { error: 'No entry matches that substring' }
    if (matches.length > 1) return { error: `${matches.length} entries match — be more specific` }
    const idx = entries.indexOf(matches[0])
    entries.splice(idx, 1)
    this._save(target)
    return {}
  }

  read(target: 'memory' | 'user'): string[] {
    return [...this._entriesFor(target)]
  }

  private _entriesFor(target: 'memory' | 'user'): string[] {
    return target === 'user' ? this.userEntries : this.memoryEntries
  }

  private _save(target: 'memory' | 'user'): void {
    const dir = getMemoryDir()
    mkdirSync(dir, { recursive: true })
    const file = target === 'user' ? 'USER.md' : 'MEMORY.md'
    const entries = this._entriesFor(target)
    writeFileSync(join(dir, file), entries.join(ENTRY_DELIMITER))
  }

  private _readFile(path: string): string[] {
    if (!existsSync(path)) return []
    const raw = readFileSync(path, 'utf-8').trim()
    if (!raw) return []
    return raw.split(ENTRY_DELIMITER).map(e => e.trim()).filter(Boolean)
  }
}

// ── Memory Tool ─────────────────────────────────────────────────────────

const memorySchema = z.object({
  action: z.enum(['add', 'replace', 'remove', 'read']).describe('Action to perform'),
  target: z.enum(['memory', 'user']).default('memory').describe('Which store: memory (observations) or user (user preferences)'),
  content: z.string().optional().describe('Content to add or replace with'),
  substring: z.string().optional().describe('Unique substring to match for replace/remove'),
})

export class MemoryTool extends BaseTool<typeof memorySchema> {
  readonly name = 'memory'
  readonly description = `Persistent curated memory across sessions.
- memory: your observations, environment facts, tool quirks, lessons learned
- user: what you know about the user (preferences, style, habits)
Actions: add (new entry), replace (update by substring match), remove (delete by substring match), read (list entries)`
  readonly inputSchema = memorySchema
  readonly permission = 'default' as const

  store = new MemoryStore()

  async execute(input: z.infer<typeof memorySchema>, _ctx: ToolExecutionContext): Promise<ToolResult> {
    const { action, target, content, substring } = input

    switch (action) {
      case 'add': {
        if (!content) return this.err('content is required for add')
        const r = this.store.add(target, content)
        if (r.error) return this.err(r.error)
        return this.ok(`Added to ${target}. Entries: ${this.store.read(target).length}`)
      }
      case 'replace': {
        if (!substring || !content) return this.err('substring and content are required for replace')
        const r = this.store.replace(target, substring, content)
        if (r.error) return this.err(r.error)
        return this.ok(`Replaced entry in ${target}.`)
      }
      case 'remove': {
        if (!substring) return this.err('substring is required for remove')
        const r = this.store.remove(target, substring)
        if (r.error) return this.err(r.error)
        return this.ok(`Removed entry from ${target}.`)
      }
      case 'read': {
        const entries = this.store.read(target)
        if (!entries.length) return this.ok(`${target} is empty.`)
        return this.ok(entries.map((e, i) => `[${i + 1}] ${e}`).join('\n'))
      }
    }
  }
}
