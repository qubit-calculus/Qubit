import { describe, it, expect, mock, beforeEach } from 'bun:test'
import { SkillManager } from './skill-manager.js'
import type { Skill } from './index.js'

// ── Mock MemoryEngine ────────────────────────────────────────────────────

function createMockMemoryEngine() {
  const stored: Array<{ content: string; embeddings?: number[]; source?: string; tags?: string[]; metadata?: Record<string, unknown> }> = []

  return {
    stored,
    storeMemory: mock(async (content: string, opts?: any) => {
      stored.push({ content, ...opts })
      return 'mock-id'
    }),
    similaritySearch: mock(async (vector: number[], limit: number) => {
      return stored.slice(0, limit).map((s, i) => ({
        record: {
          id: `rec-${i}`,
          content: s.content,
          vector: vector,
          createdAt: Date.now(),
        },
        distance: i * 0.1,
      }))
    }),
    search: mock(async (query: string, limit: number) => {
      return stored
        .filter((s) => s.content.includes(query))
        .slice(0, limit)
        .map((s, i) => ({
          record: {
            id: `rec-${i}`,
            content: s.content,
            vector: [0.1],
            createdAt: Date.now(),
          },
          distance: i * 0.1,
        }))
    }),
  }
}

function createSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    id: 'skill-1',
    name: 'test_tool',
    description: 'A test tool that does things',
    code: 'export function execute() { return "hello" }',
    inputSchema: { type: 'object' },
    examples: ['example 1'],
    version: 1,
    createdAt: new Date(),
    ...overrides,
  }
}

const mockEmbedFn = mock(async (text: string) => [0.1, 0.2, 0.3])

describe('SkillManager', () => {
  let memory: ReturnType<typeof createMockMemoryEngine>
  let manager: SkillManager

  beforeEach(() => {
    memory = createMockMemoryEngine()
    manager = new SkillManager(memory as any, mockEmbedFn)
  })

  it('registerSkill() stores skill in LanceDB with embedding vector', async () => {
    const skill = createSkill()
    await manager.registerSkill(skill)

    expect(memory.storeMemory).toHaveBeenCalledTimes(1)
    const callArgs = memory.storeMemory.mock.calls[0]
    expect(JSON.parse(callArgs[0])).toMatchObject({ id: 'skill-1', name: 'test_tool' })
    expect(callArgs[1].embeddings).toEqual([0.1, 0.2, 0.3])
    expect(callArgs[1].source).toBe('ensemble')
    expect(callArgs[1].tags).toEqual(['skill'])
  })

  it('findSkill(query) returns skills via ANN search (not linear scan)', async () => {
    await manager.registerSkill(createSkill())
    await manager.registerSkill(createSkill({ id: 'skill-2', name: 'file_writer' }))

    const results = await manager.findSkill('file operations')

    expect(memory.similaritySearch).toHaveBeenCalled()
    expect(mockEmbedFn).toHaveBeenCalledWith('file operations')
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].name).toBeTruthy()
  })

  it('getSkill(id) retrieves from in-memory cache', async () => {
    const skill = createSkill()
    await manager.registerSkill(skill)

    const found = await manager.getSkill('skill-1')

    expect(found).toBeDefined()
    expect(found!.id).toBe('skill-1')
    expect(found!.name).toBe('test_tool')
    // Should NOT hit LanceDB search since it's cached
    expect(memory.search).not.toHaveBeenCalled()
  })

  it('updateSkill() bumps version and overwrites', async () => {
    const skill = createSkill()
    await manager.registerSkill(skill)

    await manager.updateSkill('skill-1', { description: 'Updated description' })

    // storeMemory called twice — once for initial register, once for update
    expect(memory.storeMemory).toHaveBeenCalledTimes(2)
    const updatedContent = JSON.parse(memory.storeMemory.mock.calls[1][0])
    expect(updatedContent.version).toBe(2)
    expect(updatedContent.description).toBe('Updated description')
    expect(updatedContent.id).toBe('skill-1')
  })

  it('healSkill() placeholder exists and does not throw', async () => {
    await expect(manager.healSkill('skill-1', 'Runtime error')).resolves.toBeUndefined()
  })
})
