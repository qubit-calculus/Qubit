import { describe, it, expect, mock } from 'bun:test'
import { Distiller } from './distiller.js'
import type { CriticVerdict } from './types.js'
import type { Message } from '@qubit/core'

const passingVerdict: CriticVerdict = {
  pass: true,
  confidence: 0.9,
  reasoning: 'Output is correct',
  suggestions: ['Add error handling'],
  modelUsed: 'gpt-4o',
}

const failingVerdict: CriticVerdict = {
  pass: false,
  confidence: 0.3,
  reasoning: 'Output has critical bugs',
  suggestions: [],
  modelUsed: 'gpt-4o',
}

function makeDistillerOutput(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    name: 'file_reader',
    description: 'Reads a file and returns its contents',
    code: 'import { z } from "zod";\nexport const inputSchema = z.object({ path: z.string() });\nexport async function execute(input: { path: string }) { return Bun.file(input.path).text(); }',
    inputSchema: { type: 'object', properties: { path: { type: 'string' } } },
    examples: ['Read a config file', 'Read package.json'],
    ...overrides,
  })
}

describe('Distiller', () => {
  it('distill() with passing verdict returns a valid Skill object', async () => {
    const queryFn = mock((_msgs: Message[]) => Promise.resolve(makeDistillerOutput()))
    const distiller = new Distiller(queryFn)
    const result = await distiller.distill('function readFile() { ... }', passingVerdict, 'Read a file')

    expect(result.wasDistilled).toBe(true)
    expect(result.reason).toBe('Successfully distilled')
    expect(result.skill).not.toBeNull()
    expect(result.skill!.name).toBe('file_reader')
    expect(result.skill!.code).toContain('execute')
    expect(result.skill!.inputSchema).toEqual({ type: 'object', properties: { path: { type: 'string' } } })
  })

  it('distill() with failing verdict returns wasDistilled=false without calling LLM', async () => {
    const queryFn = mock((_msgs: Message[]) => Promise.resolve('should not be called'))
    const distiller = new Distiller(queryFn)
    const result = await distiller.distill('output', failingVerdict, 'task')

    expect(result.wasDistilled).toBe(false)
    expect(result.skill).toBeNull()
    expect(result.reason).toContain('Critic rejected')
    expect(queryFn).not.toHaveBeenCalled()
  })

  it('extracted Skill has valid TypeScript code containing export/function and zod', async () => {
    const queryFn = mock((_msgs: Message[]) => Promise.resolve(makeDistillerOutput()))
    const distiller = new Distiller(queryFn)
    const result = await distiller.distill('trace', passingVerdict, 'task')

    expect(result.skill).not.toBeNull()
    expect(result.skill!.code).toContain('export')
    expect(result.skill!.code).toContain('function')
    expect(result.skill!.code).toContain('z.object')
  })

  it('distill() generates a unique UUID id and sets version to 1', async () => {
    const queryFn = mock((_msgs: Message[]) => Promise.resolve(makeDistillerOutput()))
    const distiller = new Distiller(queryFn)

    const result1 = await distiller.distill('trace', passingVerdict, 'task')
    const result2 = await distiller.distill('trace', passingVerdict, 'task')

    expect(result1.skill!.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(result2.skill!.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(result1.skill!.id).not.toBe(result2.skill!.id)
    expect(result1.skill!.version).toBe(1)
    expect(result2.skill!.version).toBe(1)
  })

  it('returns failure when LLM output is unparseable', async () => {
    const queryFn = mock((_msgs: Message[]) => Promise.resolve('Not JSON at all'))
    const distiller = new Distiller(queryFn)
    const result = await distiller.distill('trace', passingVerdict, 'task')

    expect(result.wasDistilled).toBe(false)
    expect(result.skill).toBeNull()
    expect(result.reason).toContain('Failed to parse distiller output')
  })

  it('includes critic suggestions in the distillation prompt', async () => {
    const queryFn = mock((_msgs: Message[]) => Promise.resolve(makeDistillerOutput()))
    const distiller = new Distiller(queryFn)
    await distiller.distill('trace', passingVerdict, 'task')

    const calledMessages = queryFn.mock.calls[0][0] as Message[]
    const prompt = calledMessages[0].content as string
    expect(prompt).toContain('Add error handling')
  })
})
