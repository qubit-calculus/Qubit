import { describe, test, expect } from 'bun:test'
import {
  estimateMessageTokens,
  estimateToolDefsTokens,
  estimateTokens,
} from './tokenizer'

describe('estimateTokens', () => {
  test('empty string is 0 tokens', () => {
    expect(estimateTokens('')).toBe(0)
  })

  test('5 chars = 2 tokens (ceil(10/5))', () => {
    expect(estimateTokens('hello')).toBe(2)
  })

  test('10 chars = 4 tokens', () => {
    expect(estimateTokens('helloworld')).toBe(4)
  })
})

describe('estimateMessageTokens', () => {
  test('empty message has overhead only', () => {
    const tokens = estimateMessageTokens({})
    // 12 chars overhead → ceil(24/5) = 5
    expect(tokens).toBe(5)
  })

  test('content adds to count', () => {
    const tokens = estimateMessageTokens({ content: 'Hello world!' })
    // 12 + 12 = 24 chars → ceil(48/5) = 10
    expect(tokens).toBe(10)
  })

  test('media items add fixed 256 tokens each', () => {
    const tokens = estimateMessageTokens({ mediaItems: 2 })
    // 12 overhead → 5 tokens + 2*256 = 517
    expect(tokens).toBe(5 + 512)
  })

  test('tool calls contribute their text lengths', () => {
    const tokens = estimateMessageTokens({
      toolCalls: [
        { id: 'abc', type: 'function', function: { name: 'test', arguments: '{}' } },
      ],
    })
    // 12 + 3 + 8 + 4 + 2 = 29 chars → ceil(58/5) = 12
    expect(tokens).toBe(12)
  })
})

describe('estimateToolDefsTokens', () => {
  test('empty array is 0', () => {
    expect(estimateToolDefsTokens([])).toBe(0)
  })

  test('single tool definition', () => {
    const tokens = estimateToolDefsTokens([
      { function: { name: 'read_file', description: 'Read a file' } },
    ])
    // 9 + 11 + 0 + 20 = 40 → ceil(80/5) = 16
    expect(tokens).toBe(16)
  })
})
