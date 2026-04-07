import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'

// ── hermes-paths ─────────────────────────────────────────────────────────────

import {
  getQubitHome,
  getOptionalSkillsDir,
  displayQubitHome,
  parseReasoningEffort,
  VALID_REASONING_EFFORTS,
  OPENROUTER_BASE_URL,
  AI_GATEWAY_BASE_URL,
  NOUS_API_BASE_URL,
} from './hermes-paths'

describe('hermes-paths', () => {
  const origEnv = process.env.QUBIT_HOME

  afterEach(() => {
    if (origEnv !== undefined) process.env.QUBIT_HOME = origEnv
    else delete process.env.QUBIT_HOME
  })

  test('getQubitHome defaults to ~/.qubit', () => {
    delete process.env.QUBIT_HOME
    expect(getQubitHome()).toBe(join(process.env.HOME!, '.qubit'))
  })

  test('getQubitHome respects env override', () => {
    process.env.QUBIT_HOME = '/tmp/testqb'
    expect(getQubitHome()).toBe('/tmp/testqb')
  })

  test('getOptionalSkillsDir default', () => {
    delete process.env.QUBIT_OPTIONAL_SKILLS
    const result = getOptionalSkillsDir()
    expect(result).toContain('optional-skills')
  })

  test('displayQubitHome uses ~ shorthand', () => {
    delete process.env.QUBIT_HOME
    const display = displayQubitHome()
    expect(display).toMatch(/^~\//)
  })

  test('parseReasoningEffort valid values', () => {
    const high = parseReasoningEffort('high')
    expect(high).toBeDefined()
    expect(high!.effort).toBe('high')

    const xhigh = parseReasoningEffort('xhigh')
    expect(xhigh!.effort).toBe('xhigh')

    const none = parseReasoningEffort('none')
    expect(none).toBeDefined()
    expect(none!.enabled).toBe(false)

    expect(parseReasoningEffort('invalid')).toBeUndefined()
    expect(parseReasoningEffort('')).toBeUndefined()
  })

  test('VALID_REASONING_EFFORTS has 5 entries', () => {
    expect(VALID_REASONING_EFFORTS).toHaveLength(5)
  })

  test('API URL constants are defined', () => {
    expect(OPENROUTER_BASE_URL).toContain('openrouter.ai')
    expect(AI_GATEWAY_BASE_URL).toBeDefined()
    expect(NOUS_API_BASE_URL).toBeDefined()
  })
})

// ── hermes-time ──────────────────────────────────────────────────────────────

import {
  getTimezoneName,
  now,
  formatTime,
  shortTime,
  resetTimezoneCache,
} from './hermes-time'

describe('hermes-time', () => {
  const origTz = process.env.QUBIT_TIMEZONE

  beforeEach(() => {
    resetTimezoneCache()
  })

  afterEach(() => {
    if (origTz !== undefined) process.env.QUBIT_TIMEZONE = origTz
    else delete process.env.QUBIT_TIMEZONE
    resetTimezoneCache()
  })

  test('getTimezoneName from env', () => {
    process.env.QUBIT_TIMEZONE = 'America/New_York'
    expect(getTimezoneName()).toBe('America/New_York')
  })

  test('getTimezoneName empty without config', () => {
    delete process.env.QUBIT_TIMEZONE
    // Without a config file, should return '' (server local)
    const tz = getTimezoneName()
    expect(typeof tz).toBe('string')
  })

  test('now returns a Date', () => {
    const d = now()
    expect(d).toBeInstanceOf(Date)
    expect(d.getTime()).toBeLessThanOrEqual(Date.now())
  })

  test('formatTime produces readable string', () => {
    process.env.QUBIT_TIMEZONE = 'UTC'
    const d = new Date('2024-01-15T12:30:00Z')
    const formatted = formatTime(d)
    expect(formatted).toContain('2024')
    expect(formatted).toContain('12')
  })

  test('shortTime returns HH:MM', () => {
    process.env.QUBIT_TIMEZONE = 'UTC'
    const d = new Date('2024-01-15T08:05:00Z')
    const short = shortTime(d)
    expect(short).toMatch(/\d{2}:\d{2}/)
  })

  test('resetTimezoneCache clears cache', () => {
    process.env.QUBIT_TIMEZONE = 'Asia/Tokyo'
    expect(getTimezoneName()).toBe('Asia/Tokyo')

    process.env.QUBIT_TIMEZONE = 'Europe/London'
    // Should still be Tokyo since cached
    expect(getTimezoneName()).toBe('Asia/Tokyo')

    resetTimezoneCache()
    expect(getTimezoneName()).toBe('Europe/London')
  })
})

// ── session-store ────────────────────────────────────────────────────────────

import { SessionDB } from './session-store'

describe('SessionDB', () => {
  let db: SessionDB
  let dbPath: string

  beforeEach(() => {
    dbPath = join(tmpdir(), `qubit-test-${Date.now()}-${Math.random().toString(36).slice(2)}.db`)
    db = new SessionDB(dbPath)
  })

  afterEach(() => {
    db.close()
    try { rmSync(dbPath) } catch { /* ignore */ }
    try { rmSync(dbPath + '-wal') } catch { /* ignore */ }
    try { rmSync(dbPath + '-shm') } catch { /* ignore */ }
  })

  test('create and retrieve session', () => {
    const id = db.createSession({ id: 'sess-1', source: 'cli', model: 'claude-sonnet-4-6' })
    expect(id).toBe('sess-1')

    const session = db.getSession('sess-1')
    expect(session).not.toBeNull()
    expect(session!.source).toBe('cli')
    expect(session!.model).toBe('claude-sonnet-4-6')
    expect(session!.messageCount).toBe(0)
  })

  test('end session sets reason', () => {
    db.createSession({ id: 'sess-2', source: 'gateway' })
    db.endSession('sess-2', 'user_exit')
    const session = db.getSession('sess-2')
    expect(session!.endReason).toBe('user_exit')
    expect(session!.endedAt).toBeGreaterThan(0)
  })

  test('add messages and count', () => {
    db.createSession({ id: 'sess-3', source: 'cli' })

    db.addMessage({ sessionId: 'sess-3', role: 'user', content: 'Hello' })
    db.addMessage({ sessionId: 'sess-3', role: 'assistant', content: 'Hi' })
    db.addMessage({ sessionId: 'sess-3', role: 'tool', content: '{"result": 42}', toolName: 'calculator' })

    const session = db.getSession('sess-3')
    expect(session!.messageCount).toBe(3)
    expect(session!.toolCallCount).toBe(1)

    const messages = db.getMessages('sess-3')
    expect(messages).toHaveLength(3)
    expect(messages[0].role).toBe('user')
    expect(messages[0].content).toBe('Hello')
    expect(messages[2].toolName).toBe('calculator')
  })

  test('update token counts', () => {
    db.createSession({ id: 'sess-4', source: 'cli' })

    db.updateTokenCounts('sess-4', { inputTokens: 100, outputTokens: 50 })
    db.updateTokenCounts('sess-4', { inputTokens: 200, outputTokens: 80 })

    const session = db.getSession('sess-4')
    expect(session!.inputTokens).toBe(300)
    expect(session!.outputTokens).toBe(130)
  })

  test('list sessions with ordering', () => {
    db.createSession({ id: 'a', source: 'cli' })
    db.createSession({ id: 'b', source: 'gateway' })
    db.createSession({ id: 'c', source: 'cli' })

    const all = db.listSessions()
    expect(all).toHaveLength(3)
    // Most recent first
    expect(all[0].id).toBe('c')

    const cliOnly = db.listSessions({ source: 'cli' })
    expect(cliOnly).toHaveLength(2)

    const limited = db.listSessions({ limit: 1 })
    expect(limited).toHaveLength(1)
  })

  test('FTS search messages', () => {
    db.createSession({ id: 'fts-1', source: 'cli' })
    db.addMessage({ sessionId: 'fts-1', role: 'user', content: 'Please analyze the Kubernetes deployment' })
    db.addMessage({ sessionId: 'fts-1', role: 'assistant', content: 'The deployment looks correct' })
    db.addMessage({ sessionId: 'fts-1', role: 'user', content: 'What about the Docker image?' })

    const results = db.searchMessages('Kubernetes')
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].content).toContain('Kubernetes')
  })

  test('update title', () => {
    db.createSession({ id: 'title-1', source: 'cli' })
    db.updateTitle('title-1', 'My Session')
    const session = db.getSession('title-1')
    expect(session!.title).toBe('My Session')
  })

  test('getStats returns correct totals', () => {
    db.createSession({ id: 's1', source: 'cli' })
    db.createSession({ id: 's2', source: 'cli' })
    db.addMessage({ sessionId: 's1', role: 'user', content: 'hello' })
    db.addMessage({ sessionId: 's2', role: 'user', content: 'world' })
    db.updateTokenCounts('s1', { inputTokens: 50 })
    db.updateTokenCounts('s2', { inputTokens: 100 })

    const stats = db.getStats()
    expect(stats.sessions).toBe(2)
    expect(stats.messages).toBe(2)
    expect(stats.totalInputTokens).toBe(150)
  })
})

// ── toolset-registry ─────────────────────────────────────────────────────────

import {
  QUBIT_CORE_TOOLS,
  getToolset,
  resolveToolset,
  getToolsetNames,
  registerToolset,
  isToolInToolset,
} from './toolset-registry'

describe('toolset-registry', () => {
  test('QUBIT_CORE_TOOLS is a non-empty array', () => {
    expect(QUBIT_CORE_TOOLS.length).toBeGreaterThan(20)
    expect(QUBIT_CORE_TOOLS).toContain('web_search')
    expect(QUBIT_CORE_TOOLS).toContain('terminal')
    expect(QUBIT_CORE_TOOLS).toContain('memory')
  })

  test('getToolset returns definition', () => {
    const web = getToolset('web')
    expect(web).toBeDefined()
    expect(web!.tools).toContain('web_search')
    expect(web!.tools).toContain('web_extract')
  })

  test('getToolset returns undefined for unknown', () => {
    expect(getToolset('nonexistent_toolset')).toBeUndefined()
  })

  test('resolveToolset resolves includes', () => {
    const devTools = resolveToolset('development')
    expect(devTools).toContain('terminal')
    expect(devTools).toContain('process')
    expect(devTools).toContain('web_search')
    expect(devTools).toContain('mixture_of_agents')
  })

  test('resolveToolset handles cycles', () => {
    // Register two toolsets that include each other
    registerToolset('cycle-a', { description: 'A', tools: ['tool_a'], includes: ['cycle-b'] })
    registerToolset('cycle-b', { description: 'B', tools: ['tool_b'], includes: ['cycle-a'] })

    const result = resolveToolset('cycle-a')
    expect(result).toContain('tool_a')
    expect(result).toContain('tool_b')
    // Should not throw or infinite loop
  })

  test('resolveToolset "all" returns union', () => {
    const all = resolveToolset('all')
    expect(all).toContain('web_search')
    expect(all).toContain('terminal')
    expect(all.length).toBeGreaterThan(10)
  })

  test('getToolsetNames returns array of names', () => {
    const names = getToolsetNames()
    expect(names).toContain('web')
    expect(names).toContain('browser')
    expect(names).toContain('terminal')
    expect(names.length).toBeGreaterThan(10)
  })

  test('isToolInToolset checks membership', () => {
    expect(isToolInToolset('web_search', 'web')).toBe(true)
    expect(isToolInToolset('terminal', 'web')).toBe(false)
  })
})

// ── toolset-distributions ────────────────────────────────────────────────────

import {
  getDistribution,
  listDistributions,
  sampleToolsets,
  registerDistribution,
} from './toolset-distributions'

describe('toolset-distributions', () => {
  test('listDistributions returns many', () => {
    const names = listDistributions()
    expect(names.length).toBeGreaterThan(10)
    expect(names).toContain('default')
    expect(names).toContain('research')
    expect(names).toContain('development')
  })

  test('getDistribution returns definition', () => {
    const d = getDistribution('default')
    expect(d).toBeDefined()
    expect(d!.toolsets.web).toBe(100)
  })

  test('getDistribution undefined for unknown', () => {
    expect(getDistribution('xyz')).toBeUndefined()
  })

  test('sampleToolsets returns array of strings', () => {
    // default has 100% for all, so all should be selected
    const selected = sampleToolsets('default')
    expect(selected.length).toBeGreaterThan(0)
    // All at 100% → all should be selected
    expect(selected).toContain('web')
    expect(selected).toContain('terminal')
  })

  test('sampleToolsets returns empty for unknown', () => {
    expect(sampleToolsets('nonexistent')).toEqual([])
  })

  test('registerDistribution adds custom', () => {
    registerDistribution('custom-test', {
      description: 'test only',
      toolsets: { web: 100 },
    })
    const d = getDistribution('custom-test')
    expect(d).toBeDefined()
    expect(d!.toolsets.web).toBe(100)
  })
})

// ── context-compressor ───────────────────────────────────────────────────────

import {
  ContextCompressor,
  estimateTokens,
  estimateMessagesTokens,
  SUMMARY_PREFIX,
} from './context-compressor'

describe('context-compressor', () => {
  test('estimateTokens returns reasonable estimate', () => {
    // ~4 chars per token
    expect(estimateTokens('hello world')).toBe(3)
    expect(estimateTokens('')).toBe(0)
    expect(estimateTokens('a'.repeat(400))).toBe(100)
  })

  test('estimateMessagesTokens sums messages', () => {
    const msgs = [
      { role: 'system', content: 'You are a helper' },
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Hi there!' },
    ]
    const tokens = estimateMessagesTokens(msgs)
    expect(tokens).toBeGreaterThan(10)
  })

  test('shouldCompress with low threshold', () => {
    const c = new ContextCompressor({ model: 'test', contextLength: 100, thresholdPercent: 0.5 })
    expect(c.shouldCompress(60)).toBe(true)
    expect(c.shouldCompress(40)).toBe(false)
  })

  test('shouldCompressPreflight estimates messages', () => {
    const c = new ContextCompressor({ model: 'test', contextLength: 100, thresholdPercent: 0.5 })
    const small = [{ role: 'user', content: 'hi' }]
    expect(c.shouldCompressPreflight(small)).toBe(false)

    const big = [{ role: 'user', content: 'x'.repeat(500) }]
    expect(c.shouldCompressPreflight(big)).toBe(true)
  })

  test('pruneOldToolResults replaces old tool output', () => {
    const c = new ContextCompressor({ model: 'test', contextLength: 1000 })
    const msgs = [
      { role: 'user', content: 'do something' },
      { role: 'tool', content: 'x'.repeat(300) },
      { role: 'assistant', content: 'done' },
      { role: 'user', content: 'another' },
      { role: 'assistant', content: 'ok' },
    ]

    const { messages, pruned } = c.pruneOldToolResults(msgs, 2)
    expect(pruned).toBe(1)
    expect(messages[1].content).toContain('cleared')
  })

  test('compress without summarize callback uses fallback', async () => {
    const c = new ContextCompressor({ model: 'test', contextLength: 200, thresholdPercent: 0.1, protectFirstN: 1, protectLastN: 1 })

    const msgs = Array.from({ length: 10 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Message ${i}: ${'content '.repeat(10)}`,
    }))

    const result = await c.compress(msgs)
    expect(result.messages.length).toBeLessThan(msgs.length)
    expect(result.messages[0].role).toBe('user') // head preserved
    expect(result.summary).toBeTruthy()
  })

  test('getStatus returns status object', () => {
    const c = new ContextCompressor({ model: 'test', contextLength: 1000 })
    c.updateFromUsage(500)
    const status = c.getStatus()
    expect(status.lastPromptTokens).toBe(500)
    expect(status.contextLength).toBe(1000)
    expect(status.usagePercent).toBe(50)
    expect(status.compressionCount).toBe(0)
  })

  test('SUMMARY_PREFIX is defined', () => {
    expect(SUMMARY_PREFIX).toContain('CONTEXT COMPACTION')
  })
})

// ── trajectory-compressor ────────────────────────────────────────────────────

import { TrajectoryCompressor, DEFAULT_TRAJECTORY_CONFIG } from './trajectory-compressor'

describe('trajectory-compressor', () => {
  test('DEFAULT_TRAJECTORY_CONFIG has sensible defaults', () => {
    expect(DEFAULT_TRAJECTORY_CONFIG.targetMaxTokens).toBe(15_250)
    expect(DEFAULT_TRAJECTORY_CONFIG.summaryTargetTokens).toBe(750)
    expect(DEFAULT_TRAJECTORY_CONFIG.protectFirstSystem).toBe(true)
    expect(DEFAULT_TRAJECTORY_CONFIG.protectLastNTurns).toBe(4)
  })

  test('skips trajectories under target', async () => {
    const tc = new TrajectoryCompressor()
    const turns = [
      { role: 'system', content: 'You are helpful' },
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Hi' },
    ]

    const { turns: result, metrics } = await tc.compressTrajectory(turns)
    expect(result).toHaveLength(3)
    expect(metrics.skippedUnderTarget).toBe(true)
    expect(metrics.wasCompressed).toBe(false)
  })

  test('compresses large trajectories', async () => {
    const tc = new TrajectoryCompressor({
      targetMaxTokens: 50,
      protectLastNTurns: 2,
      summaryTargetTokens: 100,
    })
    // Build a trajectory with many middle turns to ensure compression actually saves tokens
    const turns: { role: string; content: string }[] = [
      { role: 'system', content: 'System prompt' },
      { role: 'user', content: 'Start' },
    ]
    // Add 20 large middle turns
    for (let i = 0; i < 20; i++) {
      turns.push({ role: i % 2 === 0 ? 'assistant' : 'user', content: `Turn ${i}: ${'x'.repeat(500)}` })
    }
    // Last 2 tail turns
    turns.push({ role: 'user', content: 'Final Q' })
    turns.push({ role: 'assistant', content: 'Final A' })

    const { turns: result, metrics } = await tc.compressTrajectory(turns)
    expect(metrics.wasCompressed).toBe(true)
    expect(result.length).toBeLessThan(turns.length)
    expect(metrics.tokensSaved).toBeGreaterThan(0)
    expect(metrics.compressionRatio).toBeGreaterThan(1)
  })

  test('compressBatch processes multiple trajectories', async () => {
    const tc = new TrajectoryCompressor({ targetMaxTokens: 30 })
    const trajs = [
      [{ role: 'user', content: 'short' }],
      [
        { role: 'system', content: 'x'.repeat(200) },
        { role: 'user', content: 'y'.repeat(200) },
        { role: 'assistant', content: 'z'.repeat(200) },
        { role: 'user', content: 'a'.repeat(200) },
        { role: 'assistant', content: 'b'.repeat(200) },
        { role: 'user', content: 'c'.repeat(200) },
        { role: 'assistant', content: 'd'.repeat(200) },
        { role: 'user', content: 'e'.repeat(200) },
        { role: 'assistant', content: 'f'.repeat(200) },
      ],
    ]

    const { results, aggregate } = await tc.compressBatch(trajs)
    expect(results).toHaveLength(2)
    expect(aggregate.totalTrajectories).toBe(2)
    expect(aggregate.compressed).toBeGreaterThanOrEqual(1)
  })
})
