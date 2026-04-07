import type { Skill } from './index.js'
import type { HealResult } from './types.js'
import type { MemoryEngine, SearchResult } from '@qubit/memory'
import type { SkillHealer } from './healer.js'

// ── SkillManager — LanceDB-backed ANN Skill Storage ─────────────────────
//
// Stores distilled Skills in LanceDB with ANN-indexed embeddings for fast
// semantic retrieval. Replaced the simple Map-based stub with production-grade
// vector search via MemoryEngine.
//
// Architecture:
//   - LanceDB (via MemoryEngine) for ANN vector search
//   - In-memory Map for fast ID lookups
//   - Skills stored as JSON in MemoryRecord.content with metadata

export type EmbedFn = (text: string) => Promise<number[]>

export class SkillManager {
  private readonly memory: MemoryEngine
  private readonly embedFn: EmbedFn
  private readonly cache = new Map<string, Skill>()
  private healer?: SkillHealer

  constructor(memory: MemoryEngine, embedFn: EmbedFn, healer?: SkillHealer) {
    this.memory = memory
    this.embedFn = embedFn
    this.healer = healer
  }

  /** Attach a SkillHealer after construction (avoids circular dependency) */
  setHealer(healer: SkillHealer): void {
    this.healer = healer
  }

  async registerSkill(skill: Skill): Promise<void> {
    const embedding = await this.embedFn(`${skill.name} ${skill.description}`)

    await this.memory.storeMemory(JSON.stringify(skill), {
      embeddings: embedding,
      source: 'ensemble',
      tags: ['skill'],
      metadata: { skillId: skill.id, version: skill.version },
    })

    this.cache.set(skill.id, skill)
    console.log(`[Learning] Registered skill: ${skill.name} v${skill.version}`)
  }

  async findSkill(query: string, limit = 5): Promise<Skill[]> {
    const embedding = await this.embedFn(query)
    const results: SearchResult[] = await this.memory.similaritySearch(embedding, limit)

    return results
      .map((r) => {
        try {
          return JSON.parse(r.record.content) as Skill
        } catch {
          return null
        }
      })
      .filter((s): s is Skill => s !== null)
  }

  async getSkill(id: string): Promise<Skill | undefined> {
    // Check in-memory cache first
    const cached = this.cache.get(id)
    if (cached) return cached

    // Fallback: search LanceDB
    const results = await this.memory.search(id, 10)
    for (const r of results) {
      try {
        const skill = JSON.parse(r.record.content) as Skill
        if (skill.id === id) {
          this.cache.set(id, skill)
          return skill
        }
      } catch {
        // Skip unparseable records
      }
    }

    return undefined
  }

  async updateSkill(id: string, updates: Partial<Skill>): Promise<void> {
    const existing = await this.getSkill(id)
    if (!existing) throw new Error(`Skill ${id} not found`)

    const updated: Skill = {
      ...existing,
      ...updates,
      id, // preserve original ID
      version: (existing.version ?? 0) + 1,
    }

    await this.registerSkill(updated)
  }

  /**
   * Self-healing: delegates to SkillHealer for LLM-based repair + Critic verification.
   * Returns HealResult if healer is attached, undefined otherwise.
   */
  async healSkill(skillId: string, error: string, taskDescription = ''): Promise<HealResult | undefined> {
    const skill = await this.getSkill(skillId)
    if (!skill) {
      console.log(`[Learning] Cannot heal unknown skill: ${skillId}`)
      return undefined
    }
    if (!this.healer) {
      console.log(`[Learning] Skill ${skillId} failed: ${error}. No healer attached.`)
      return undefined
    }
    return this.healer.heal(skill, error, taskDescription)
  }
}
