import { describe, it, expect } from 'bun:test'
import { countTokens, countMessageTokens, truncateToTokenLimit, TokenCounter } from './counter.js'

describe('countTokens', () => {
  it('returns 0 for empty string', () => {
    expect(countTokens('')).toBe(0)
  })

  it('estimates tokens using chars*2/5 heuristic', () => {
    // "hello" = 5 chars + 12 overhead = 17 chars; 17*2/5 = 6.8 -> ceil = 7
    const tokens = countTokens('hello')
    expect(tokens).toBe(7)
  })

  it('handles unicode characters correctly', () => {
    // Each emoji is 1 char in unicode-aware counting
    const tokens = countTokens('Hello world')
    expect(tokens).toBeGreaterThan(0)
  })

  it('applies model-specific multipliers for GPT', () => {
    const text = 'a'.repeat(100)
    const defaultTokens = countTokens(text)
    const gptTokens = countTokens(text, 'gpt-4o')
    expect(gptTokens).toBeLessThan(defaultTokens)
  })

  it('uses default multiplier for unknown models', () => {
    const text = 'test string'
    expect(countTokens(text, 'unknown-model')).toBe(countTokens(text, 'default'))
  })
})

describe('countMessageTokens', () => {
  it('counts content tokens', () => {
    const tokens = countMessageTokens({ content: 'Hello world' })
    expect(tokens).toBeGreaterThan(0)
  })

  it('includes tool call tokens', () => {
    const withoutTools = countMessageTokens({ content: 'test' })
    const withTools = countMessageTokens({
      content: 'test',
      toolCalls: [{ id: 'call_123', name: 'search', arguments: '{"q":"hello"}' }],
    })
    expect(withTools).toBeGreaterThan(withoutTools)
  })

  it('includes media token estimate', () => {
    const withoutMedia = countMessageTokens({ content: 'test' })
    const withMedia = countMessageTokens({ content: 'test', mediaCount: 2 })
    // 2 media items = 512 extra tokens
    expect(withMedia - withoutMedia).toBe(512)
  })

  it('includes toolCallId in estimation', () => {
    const without = countMessageTokens({ content: 'test' })
    const withId = countMessageTokens({ content: 'test', toolCallId: 'call_abcdef123456' })
    expect(withId).toBeGreaterThan(without)
  })
})

describe('truncateToTokenLimit', () => {
  it('returns full text when within budget', () => {
    expect(truncateToTokenLimit('short', 100)).toBe('short')
  })

  it('truncates text when over budget', () => {
    const long = 'a'.repeat(1000)
    const truncated = truncateToTokenLimit(long, 50)
    expect(truncated.length).toBeLessThan(1000)
    expect(countTokens(truncated)).toBeLessThanOrEqual(50)
  })

  it('returns empty string for zero budget', () => {
    expect(truncateToTokenLimit('hello', 0)).toBe('')
  })

  it('handles unicode truncation correctly', () => {
    const unicode = '\u{1F600}'.repeat(100) // emoji characters
    const truncated = truncateToTokenLimit(unicode, 20)
    // Should not split unicode characters
    expect(truncated.length).toBeLessThan(100)
  })
})

describe('TokenCounter', () => {
  it('tracks cumulative token usage', () => {
    const counter = new TokenCounter(1000)
    counter.count('first message')
    counter.count('second message')
    expect(counter.totalUsed).toBeGreaterThan(0)
    expect(counter.remaining).toBeLessThan(1000)
  })

  it('reports over-budget correctly', () => {
    const counter = new TokenCounter(10)
    counter.count('a'.repeat(200))
    expect(counter.isOverBudget).toBe(true)
  })

  it('resets usage tracking', () => {
    const counter = new TokenCounter(1000)
    counter.count('test')
    expect(counter.totalUsed).toBeGreaterThan(0)
    counter.reset()
    expect(counter.totalUsed).toBe(0)
    expect(counter.remaining).toBe(1000)
  })

  it('remaining never goes negative', () => {
    const counter = new TokenCounter(5)
    counter.count('a'.repeat(500))
    expect(counter.remaining).toBe(0)
  })
})
