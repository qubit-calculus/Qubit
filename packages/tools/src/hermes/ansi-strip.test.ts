import { describe, expect, test } from 'bun:test'
import { stripAnsi } from './ansi-strip.js'

describe('stripAnsi', () => {
  test('returns plain text unchanged', () => {
    expect(stripAnsi('hello world')).toBe('hello world')
  })

  test('strips color codes', () => {
    expect(stripAnsi('\x1b[31mred\x1b[0m')).toBe('red')
    expect(stripAnsi('\x1b[1;32mbold green\x1b[0m')).toBe('bold green')
  })

  test('strips cursor movement', () => {
    expect(stripAnsi('foo\x1b[2Jbar')).toBe('foobar')
  })

  test('handles empty string', () => {
    expect(stripAnsi('')).toBe('')
  })

  test('handles mixed content', () => {
    expect(stripAnsi('a\x1b[31mb\x1b[0mc')).toBe('abc')
  })
})
