import { describe, test, expect } from 'bun:test'
import { canonicalId, parseCanonicalId, matchAllowed, type Sender } from './identity'

describe('canonicalId', () => {
  test('lowercases platform', () => {
    expect(canonicalId('Telegram', '12345')).toBe('telegram:12345')
  })

  test('trims id', () => {
    expect(canonicalId('slack', '  U123  ')).toBe('slack:U123')
  })
})

describe('parseCanonicalId', () => {
  test('parses valid canonical', () => {
    const result = parseCanonicalId('telegram:12345')
    expect(result).toEqual({ platform: 'telegram', id: '12345' })
  })

  test('returns null for bare id', () => {
    expect(parseCanonicalId('12345')).toBeNull()
  })

  test('returns null for empty string', () => {
    expect(parseCanonicalId('')).toBeNull()
  })
})

describe('matchAllowed', () => {
  const sender: Sender = {
    platformId: '12345',
    username: 'alice',
    platform: 'telegram',
  }

  test('matches bare platform ID', () => {
    expect(matchAllowed(sender, ['12345'])).toBe(true)
  })

  test('matches @username', () => {
    expect(matchAllowed(sender, ['@alice'])).toBe(true)
  })

  test('matches pipe format (id|username)', () => {
    expect(matchAllowed(sender, ['12345|alice'])).toBe(true)
    expect(matchAllowed(sender, ['99999|alice'])).toBe(true) // username match
  })

  test('matches canonical format', () => {
    expect(matchAllowed(sender, ['telegram:12345'])).toBe(true)
  })

  test('canonical is case-insensitive for platform', () => {
    expect(matchAllowed(sender, ['Telegram:12345'])).toBe(true)
  })

  test('rejects non-matching', () => {
    expect(matchAllowed(sender, ['99999'])).toBe(false)
    expect(matchAllowed(sender, ['@bob'])).toBe(false)
    expect(matchAllowed(sender, ['discord:12345'])).toBe(false)
  })

  test('empty allowed list returns false', () => {
    expect(matchAllowed(sender, [])).toBe(false)
  })
})
