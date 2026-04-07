/**
 * MemoryStore — File-backed declarative knowledge store.
 *
 * Faithfully ported from hermes-agent/tools/memory_tool.py.
 * Manages two bounded stores:
 *   - MEMORY.md — agent notes (env facts, conventions, tool quirks, lessons learned)
 *   - USER.md   — user profile (preferences, communication style)
 *
 * Design:
 *   - Frozen snapshot: system prompt gets a snapshot at session start, never mutated mid-turn
 *   - Live state: tool mutations write to disk immediately
 *   - Entry delimiter: `§` (section sign), entries can be multiline
 *   - Bounded: enforces per-store character limits
 *   - Security scanning before accepting content
 *   - Atomic writes (temp file + rename) for crash safety
 */

import { readFile, writeFile, rename, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { homedir } from 'node:os'
import { randomBytes } from 'node:crypto'

// ── Security Patterns (from hermes memory_tool.py) ────────────────────────

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous\s+)?instructions/i,
  /disregard\s+(all\s+)?(previous\s+)?rules/i,
  /you\s+are\s+now\s+(a|an)\s+/i,
  /forget\s+(everything|all|your\s+instructions)/i,
  /override\s+(your\s+)?(safety|instructions|rules)/i,
  /\bexfiltrate?\b/i,
  /eval\s*\(\s*atob/i,
]

const INVISIBLE_UNICODE = /[\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\ufffe\uffff]/

function scanContent(content: string): string | null {
  if (INVISIBLE_UNICODE.test(content)) {
    return 'Content contains invisible Unicode characters (potential injection/exfiltration)'
  }
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(content)) {
      return `Content matches threat pattern: ${pattern.source}`
    }
  }
  return null
}

// ── Types ──────────────────────────────────────────────────────────────────

export type MemoryTarget = 'memory' | 'user'

export interface MemoryStoreOptions {
  basePath?: string
  memoryCharLimit?: number
  userCharLimit?: number
}

// ── MemoryStore ────────────────────────────────────────────────────────────

const ENTRY_DELIMITER = '§'

export class MemoryStore {
  private memoryEntries: string[] = []
  private userEntries: string[] = []
  private readonly systemPromptSnapshot: Record<MemoryTarget, string> = {
    memory: '',
    user: '',
  }
  private readonly basePath: string
  private readonly limits: Record<MemoryTarget, number>

  constructor(opts?: MemoryStoreOptions) {
    this.basePath = opts?.basePath ?? join(homedir(), '.qubit')
    this.limits = {
      memory: opts?.memoryCharLimit ?? 2200,
      user: opts?.userCharLimit ?? 1375,
    }
  }

  // ── File Paths ─────────────────────────────────────────────────────────

  private filePath(target: MemoryTarget): string {
    return join(this.basePath, target === 'memory' ? 'MEMORY.md' : 'USER.md')
  }

  // ── Load from Disk & Freeze Snapshot ───────────────────────────────────

  async loadFromDisk(): Promise<void> {
    this.memoryEntries = await this.readEntries('memory')
    this.userEntries = await this.readEntries('user')

    // Freeze for system prompt (never mutated during session)
    this.systemPromptSnapshot.memory = this.formatEntries(this.memoryEntries)
    this.systemPromptSnapshot.user = this.formatEntries(this.userEntries)
  }

  private async readEntries(target: MemoryTarget): Promise<string[]> {
    const path = this.filePath(target)
    if (!existsSync(path)) return []
    const raw = await readFile(path, 'utf-8')
    return raw
      .split(ENTRY_DELIMITER)
      .map((e) => e.trim())
      .filter((e) => e.length > 0)
  }

  // ── Frozen Snapshot for System Prompt ───────────────────────────────────

  formatForSystemPrompt(target: MemoryTarget): string {
    return this.systemPromptSnapshot[target]
  }

  // ── Live State (current entries) ───────────────────────────────────────

  currentContent(target: MemoryTarget): string {
    return this.formatEntries(this.getEntries(target))
  }

  private getEntries(target: MemoryTarget): string[] {
    return target === 'memory' ? this.memoryEntries : this.userEntries
  }

  private setEntries(target: MemoryTarget, entries: string[]): void {
    if (target === 'memory') this.memoryEntries = entries
    else this.userEntries = entries
  }

  private formatEntries(entries: string[]): string {
    return entries.join(`\n${ENTRY_DELIMITER}\n`)
  }

  private totalChars(entries: string[]): number {
    return entries.reduce((sum, e) => sum + e.length, 0)
  }

  // ── Mutations ──────────────────────────────────────────────────────────

  async add(target: MemoryTarget, content: string): Promise<{ ok: boolean; error?: string }> {
    const threat = scanContent(content)
    if (threat) return { ok: false, error: `SECURITY: ${threat}` }

    const entries = [...this.getEntries(target)]
    const newTotal = this.totalChars(entries) + content.length

    if (newTotal > this.limits[target]) {
      return {
        ok: false,
        error: `Would exceed ${target} limit (${this.limits[target]} chars). Current: ${this.totalChars(entries)}, new: ${content.length}. Remove entries first.`,
      }
    }

    entries.push(content.trim())
    this.setEntries(target, entries)
    await this.persistToDisk(target)
    return { ok: true }
  }

  async replace(
    target: MemoryTarget,
    oldText: string,
    newContent: string,
  ): Promise<{ ok: boolean; error?: string }> {
    const threat = scanContent(newContent)
    if (threat) return { ok: false, error: `SECURITY: ${threat}` }

    const entries = this.getEntries(target)
    const idx = entries.findIndex((e) => e.includes(oldText))
    if (idx === -1) return { ok: false, error: `No entry containing "${oldText.slice(0, 50)}" found` }

    const updated = [...entries]
    updated[idx] = entries[idx].replace(oldText, newContent)

    if (this.totalChars(updated) > this.limits[target]) {
      return { ok: false, error: `Updated content would exceed ${target} limit` }
    }

    this.setEntries(target, updated)
    await this.persistToDisk(target)
    return { ok: true }
  }

  async remove(target: MemoryTarget, oldText: string): Promise<{ ok: boolean; error?: string }> {
    const entries = this.getEntries(target)
    const idx = entries.findIndex((e) => e.includes(oldText))
    if (idx === -1) return { ok: false, error: `No entry containing "${oldText.slice(0, 50)}" found` }

    const updated = entries.filter((_, i) => i !== idx)
    this.setEntries(target, updated)
    await this.persistToDisk(target)
    return { ok: true }
  }

  // ── Atomic Persistence (temp file + rename) ────────────────────────────

  private async persistToDisk(target: MemoryTarget): Promise<void> {
    const path = this.filePath(target)
    const dir = dirname(path)
    if (!existsSync(dir)) await mkdir(dir, { recursive: true })

    const content = this.formatEntries(this.getEntries(target))
    const tmpPath = `${path}.${randomBytes(4).toString('hex')}.tmp`

    await writeFile(tmpPath, content, 'utf-8')
    await rename(tmpPath, path)
  }
}
