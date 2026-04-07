import { describe, expect, test } from 'bun:test'
import { fuzzyFindAndReplace } from './fuzzy-match.js'

describe('fuzzyFindAndReplace', () => {
  test('exact match replacement', () => {
    const result = fuzzyFindAndReplace('hello world', 'world', 'earth')
    expect(result.matchCount).toBe(1)
    expect(result.content).toBe('hello earth')
    expect(result.error).toBeNull()
    expect(result.strategy).toBe('exact')
  })

  test('multiple exact matches without replaceAll returns error', () => {
    const result = fuzzyFindAndReplace('aa bb aa', 'aa', 'cc')
    expect(result.matchCount).toBe(0)
    expect(result.error).toContain('2 matches')
  })

  test('multiple exact matches with replaceAll replaces all', () => {
    const result = fuzzyFindAndReplace('aa bb aa', 'aa', 'cc', true)
    expect(result.matchCount).toBe(2)
    expect(result.content).toBe('cc bb cc')
  })

  test('no match returns error', () => {
    const result = fuzzyFindAndReplace('hello world', 'xyz', 'abc')
    expect(result.matchCount).toBe(0)
    expect(result.error).toContain('Could not find')
  })

  test('empty oldString returns error', () => {
    const result = fuzzyFindAndReplace('hello', '', 'x')
    expect(result.error).toBe('oldString cannot be empty')
  })

  test('identical strings returns error', () => {
    const result = fuzzyFindAndReplace('hello', 'hello', 'hello')
    expect(result.error).toBe('oldString and newString are identical')
  })

  test('escape-normalized strategy handles \\n', () => {
    const content = 'line1\nline2\nline3'
    const result = fuzzyFindAndReplace(content, 'line1\\nline2', 'replaced')
    expect(result.matchCount).toBe(1)
    expect(result.content).toContain('replaced')
  })

  test('whitespace-normalized match', () => {
    const content = 'const   x  =  1'
    const result = fuzzyFindAndReplace(content, 'const x = 1', 'const y = 2')
    expect(result.matchCount).toBe(1)
  })
})
