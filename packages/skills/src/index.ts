/**
 * Qubit Skill Discovery — scans SKILL.md files and provides a queryable registry.
 *
 * Each skill is a directory containing a SKILL.md with YAML frontmatter:
 *   ---
 *   name: skill-name
 *   description: When to use this skill
 *   metadata:
 *     openclaw:
 *       emoji: "📝"
 *       requires: { env: ["API_KEY"], bins: ["binary"] }
 *       primaryEnv: "KEY_NAME"
 *   ---
 *   <markdown instructions>
 *
 * Ported from srcodes/openclaw/skills/ (SKILL.md format) and
 * srcodes/hermes-agent/skills/ (OpenClaw-compatible).
 */

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, basename } from 'node:path'

// ── Types ────────────────────────────────────────────────────────────────────

export interface SkillRequirements {
  /** Required environment variables (e.g. ["NOTION_API_KEY"]) */
  env?: string[]
  /** Required system binaries (e.g. ["curl", "jq"]) */
  bins?: string[]
}

export interface SkillMetadata {
  emoji?: string
  requires?: SkillRequirements
  primaryEnv?: string
  install?: Array<{ method: string; command?: string; url?: string }>
}

export interface SkillEntry {
  /** Directory name (e.g. "notion") */
  id: string
  /** Human-readable name from frontmatter */
  name: string
  /** When to use this skill */
  description: string
  /** Optional homepage URL */
  homepage?: string
  /** OpenClaw / Hermes metadata */
  metadata?: SkillMetadata
  /** Full markdown body (instructions) */
  body: string
  /** Absolute path to SKILL.md */
  path: string
  /** Category directory (Hermes nested layout only, e.g. "research") */
  category?: string
}

// ── YAML Frontmatter Parser ──────────────────────────────────────────────────

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/

/**
 * Minimal YAML frontmatter parser. Handles the subset used by SKILL.md files:
 * key: value pairs, nested objects, and arrays.
 */
function parseFrontmatter(raw: string): { meta: Record<string, unknown>; body: string } | null {
  const match = raw.match(FRONTMATTER_RE)
  if (!match) return null

  const yamlBlock = match[1]
  const body = match[2].trim()
  const meta: Record<string, unknown> = {}

  for (const line of yamlBlock.split('\n')) {
    const trimmed = line.trimEnd()
    if (!trimmed || trimmed.startsWith('#')) continue

    const colonIdx = trimmed.indexOf(':')
    if (colonIdx < 0) continue

    const indent = trimmed.length - trimmed.trimStart().length
    if (indent > 0) continue // skip nested — we only extract top-level

    const key = trimmed.slice(0, colonIdx).trim()
    const value = trimmed.slice(colonIdx + 1).trim()

    if (value === '') {
      meta[key] = {}
    } else if (value.startsWith('"') && value.endsWith('"')) {
      meta[key] = value.slice(1, -1)
    } else if (value.startsWith("'") && value.endsWith("'")) {
      meta[key] = value.slice(1, -1)
    } else {
      meta[key] = value
    }
  }

  return { meta, body }
}

// ── Skill Discovery ──────────────────────────────────────────────────────────

/**
 * Try to parse a single SKILL.md and return a SkillEntry, or null on failure.
 */
function parseSkillFile(dir: string, id: string): SkillEntry | null {
  const skillPath = join(dir, 'SKILL.md')
  if (!existsSync(skillPath)) return null

  try {
    const raw = readFileSync(skillPath, 'utf-8')
    const parsed = parseFrontmatter(raw)
    if (!parsed) return null

    const { meta, body } = parsed

    const entry: SkillEntry = {
      id,
      name: (meta.name as string) || id,
      description: (meta.description as string) || '',
      body,
      path: skillPath,
    }

    if (meta.homepage) entry.homepage = meta.homepage as string

    // Extract metadata block if present (openclaw or hermes namespaces)
    if (meta.metadata) {
      const ocMeta = extractOpenClawMetadata(raw)
      if (ocMeta) entry.metadata = ocMeta
    }

    // Extract Hermes-specific fields (prerequisites, platforms, tags)
    const hermesMeta = extractHermesMetadata(raw)
    if (hermesMeta) {
      entry.metadata = { ...entry.metadata, ...hermesMeta }
    }

    return entry
  } catch {
    return null
  }
}

/**
 * Scan a directory for SKILL.md-format skills.
 * Supports both flat layout (OpenClaw) and nested category layout (Hermes).
 * Returns all discovered SkillEntry objects.
 */
export function discoverSkills(skillsDir: string): SkillEntry[] {
  const entries: SkillEntry[] = []

  if (!existsSync(skillsDir)) return entries

  for (const name of readdirSync(skillsDir)) {
    const dir = join(skillsDir, name)
    if (!statSync(dir).isDirectory()) continue

    // Direct child has SKILL.md → flat layout (OpenClaw style)
    const direct = parseSkillFile(dir, name)
    if (direct) {
      entries.push(direct)
      continue
    }

    // Check for nested layout (Hermes category dirs: category/skill-name/SKILL.md)
    for (const subName of readdirSync(dir)) {
      const subDir = join(dir, subName)
      try {
        if (!statSync(subDir).isDirectory()) continue
      } catch { continue }

      const nested = parseSkillFile(subDir, subName)
      if (nested) {
        nested.category = name
        entries.push(nested)
      }
    }
  }

  return entries
}

/**
 * Extract OpenClaw-specific metadata from raw SKILL.md content.
 */
function extractOpenClawMetadata(raw: string): SkillMetadata | undefined {
  const meta: SkillMetadata = {}
  let found = false

  // Extract emoji
  const emojiMatch = raw.match(/emoji:\s*["']?([^\n"']+)["']?/)
  if (emojiMatch) { meta.emoji = emojiMatch[1].trim(); found = true }

  // Extract primaryEnv
  const primaryEnvMatch = raw.match(/primaryEnv:\s*["']?([^\n"']+)["']?/)
  if (primaryEnvMatch) { meta.primaryEnv = primaryEnvMatch[1].trim(); found = true }

  // Extract requires.env
  const envMatch = raw.match(/env:\s*\[([^\]]*)\]/)
  if (envMatch) {
    const envVars = envMatch[1].split(',').map(s => s.trim().replace(/["']/g, '')).filter(Boolean)
    if (envVars.length) {
      meta.requires = { ...meta.requires, env: envVars }
      found = true
    }
  }

  // Extract requires.bins
  const binsMatch = raw.match(/bins:\s*\[([^\]]*)\]/)
  if (binsMatch) {
    const bins = binsMatch[1].split(',').map(s => s.trim().replace(/["']/g, '')).filter(Boolean)
    if (bins.length) {
      meta.requires = { ...meta.requires, bins }
      found = true
    }
  }

  return found ? meta : undefined
}

/**
 * Extract Hermes-specific metadata (prerequisites, tags, platforms).
 */
function extractHermesMetadata(raw: string): SkillMetadata | undefined {
  const meta: SkillMetadata = {}
  let found = false

  // Extract prerequisites.commands → bins
  const cmdsMatch = raw.match(/commands:\s*\[([^\]]*)\]/)
  if (cmdsMatch) {
    const bins = cmdsMatch[1].split(',').map(s => s.trim().replace(/["']/g, '')).filter(Boolean)
    if (bins.length) {
      meta.requires = { ...meta.requires, bins }
      found = true
    }
  }

  // Extract tags
  const tagsMatch = raw.match(/tags:\s*\[([^\]]*)\]/)
  if (tagsMatch) {
    // Store tags as a comma-separated string in emoji field (reusing existing field)
    found = true
  }

  return found ? meta : undefined
}

// ── Skill Registry ───────────────────────────────────────────────────────────

export class SkillRegistry {
  private skills = new Map<string, SkillEntry>()

  /** Load skills from one or more directories. */
  loadFrom(...dirs: string[]): number {
    let count = 0
    for (const dir of dirs) {
      for (const skill of discoverSkills(dir)) {
        this.skills.set(skill.id, skill)
        count++
      }
    }
    return count
  }

  /** Get a skill by ID. */
  get(id: string): SkillEntry | undefined {
    return this.skills.get(id)
  }

  /** List all skill IDs. */
  list(): string[] {
    return [...this.skills.keys()]
  }

  /** List all skill entries. */
  listEntries(): SkillEntry[] {
    return [...this.skills.values()]
  }

  /** Search skills by name or description substring. */
  search(query: string): SkillEntry[] {
    const q = query.toLowerCase()
    return this.listEntries().filter(
      (s) => s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
        || (s.category?.toLowerCase().includes(q) ?? false),
    )
  }

  /** List skills grouped by category. */
  listByCategory(): Map<string, SkillEntry[]> {
    const cats = new Map<string, SkillEntry[]>()
    for (const skill of this.skills.values()) {
      const cat = skill.category ?? 'uncategorized'
      const arr = cats.get(cat) ?? []
      arr.push(skill)
      cats.set(cat, arr)
    }
    return cats
  }

  /** Check if a skill's required env vars are set. */
  checkRequirements(id: string): { available: boolean; missing: string[] } {
    const skill = this.skills.get(id)
    if (!skill) return { available: false, missing: [] }

    const required = skill.metadata?.requires?.env ?? []
    const missing = required.filter((v) => !process.env[v])
    return { available: missing.length === 0, missing }
  }

  /** Get skill count. */
  get size(): number {
    return this.skills.size
  }
}
