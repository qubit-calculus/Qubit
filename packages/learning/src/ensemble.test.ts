import { describe, it, expect, mock } from 'bun:test'
import { EnsembleOrchestrator } from './ensemble.js'
import { Critic } from './critic.js'
import { Distiller } from './distiller.js'
import type { EnsembleConfig, CriticVerdict, DistillerResult } from './types.js'
import type { ArbiterDecision } from './arbiter.js'
import type { TypedEffect } from '@qubit/core'
import type { ModelInfo, Message } from '@qubit/core'

const baseConfig: EnsembleConfig = {
  criticModelId: 'gpt-4o',
  workerModelId: 'claude-sonnet-4-6',
  maxCriticRetries: 2,
  minConfidence: 0.7,
}

const passingVerdict: CriticVerdict = {
  pass: true,
  confidence: 0.9,
  reasoning: 'Output is correct',
  suggestions: [],
  modelUsed: 'gpt-4o',
}

const failingVerdict: CriticVerdict = {
  pass: false,
  confidence: 0.3,
  reasoning: 'Output has bugs',
  suggestions: [],
  modelUsed: 'gpt-4o',
}

const successSkillJson = JSON.stringify({
  name: 'test_skill',
  description: 'A test skill',
  code: 'export function execute() { return "hello" }',
  inputSchema: { type: 'object' },
  examples: ['example 1'],
})

function makeCritic(verdict: CriticVerdict): Critic {
  const queryFn = mock((_m: ModelInfo, _msgs: Message[]) =>
    Promise.resolve(JSON.stringify(verdict)),
  )
  const critic = new Critic(baseConfig, queryFn)
  // Override evaluate to return our controlled verdict
  critic.evaluate = mock(() => Promise.resolve(verdict))
  return critic
}

function makeDistiller(result?: DistillerResult): Distiller {
  const queryFn = mock((_msgs: Message[]) => Promise.resolve(successSkillJson))
  const distiller = new Distiller(queryFn)
  if (result) {
    distiller.distill = mock(() => Promise.resolve(result))
  }
  return distiller
}

describe('EnsembleOrchestrator', () => {
  it('run() executes Worker→Critic→Distiller in sequence, returns EnsembleTrace', async () => {
    const critic = makeCritic(passingVerdict)
    const distillerResult: DistillerResult = {
      skill: { id: '1', name: 'test', description: 'test', code: 'code', inputSchema: {}, examples: [], version: 1, createdAt: new Date() },
      wasDistilled: true,
      reason: 'Successfully distilled',
    }
    const distiller = makeDistiller(distillerResult)
    const orch = new EnsembleOrchestrator(baseConfig, critic, distiller)

    const trace = await orch.run('worker output', 'test task', 'session-1')

    expect(trace.id).toBeTruthy()
    expect(trace.sessionId).toBe('session-1')
    expect(trace.phase).toBe('distiller')
    expect(trace.workerOutput).toBe('worker output')
    expect(trace.criticVerdict).toEqual(passingVerdict)
    expect(trace.distillerResult).toEqual(distillerResult)
    expect(trace.startedAt).toBeInstanceOf(Date)
    expect(trace.completedAt).toBeInstanceOf(Date)
  })

  it('Critic fail short-circuits — Distiller is NOT called', async () => {
    const critic = makeCritic(failingVerdict)
    const dummyResult: DistillerResult = { skill: null, wasDistilled: false, reason: 'should not be called' }
    const distiller = makeDistiller(dummyResult)
    const orch = new EnsembleOrchestrator(baseConfig, critic, distiller)

    const trace = await orch.run('bad output', 'task', 'session-1')

    expect(trace.phase).toBe('critic')
    expect(trace.criticVerdict?.pass).toBe(false)
    expect(trace.distillerResult).toBeUndefined()
    expect(trace.completedAt).toBeInstanceOf(Date)
    // distiller.distill is a mock — verify it was never called
    expect(distiller.distill).not.toHaveBeenCalled()
  })

  it('run() emits CallCritic and CallDistiller effects', async () => {
    const critic = makeCritic(passingVerdict)
    const distillerResult: DistillerResult = {
      skill: { id: '1', name: 'test', description: 'test', code: 'code', inputSchema: {}, examples: [], version: 1, createdAt: new Date() },
      wasDistilled: true,
      reason: 'ok',
    }
    const distiller = makeDistiller(distillerResult)
    const effects: TypedEffect[] = []
    const orch = new EnsembleOrchestrator(baseConfig, critic, distiller, (e) => effects.push(e))

    await orch.run('output', 'task', 'session-1')

    const effectTypes = effects.map((e) => e.type)
    expect(effectTypes).toContain('CallCritic')
    expect(effectTypes).toContain('CallDistiller')
    expect(effectTypes).toContain('Log')
  })

  it('Full pipeline with mock produces a distilled Skill on success', async () => {
    const critic = makeCritic(passingVerdict)
    const skill = { id: '1', name: 'file_reader', description: 'Reads files', code: 'export function execute() {}', inputSchema: {}, examples: [], version: 1, createdAt: new Date() }
    const distiller = makeDistiller({ skill, wasDistilled: true, reason: 'ok' })
    const orch = new EnsembleOrchestrator(baseConfig, critic, distiller)

    const trace = await orch.run('worker output', 'read a file', 'session-1')

    expect(trace.distillerResult?.wasDistilled).toBe(true)
    expect(trace.distillerResult?.skill?.name).toBe('file_reader')
  })

  it('isEnabled() respects Arbiter Layer — disabled when maxLayer < 3', () => {
    const critic = makeCritic(passingVerdict)
    const distiller = makeDistiller()
    const orch = new EnsembleOrchestrator(baseConfig, critic, distiller)

    const layer3: ArbiterDecision = { maxLayer: 3, reason: 'All enabled', disabled: [], budgetRemaining: 0.8 }
    const layer2: ArbiterDecision = { maxLayer: 2, reason: 'Budget low', disabled: ['learning_loop'], budgetRemaining: 0.2 }
    const layer0: ArbiterDecision = { maxLayer: 0, reason: 'Critical', disabled: [], budgetRemaining: 0.01 }

    expect(orch.isEnabled(layer3)).toBe(true)
    expect(orch.isEnabled(layer2)).toBe(false)
    expect(orch.isEnabled(layer0)).toBe(false)
  })
})
