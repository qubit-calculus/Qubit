import { describe, expect, test, beforeEach } from 'bun:test'
import { registerEnvPassthrough, isEnvPassthrough, getAllPassthrough, clearEnvPassthrough } from './env-passthrough.js'

describe('env-passthrough', () => {
  beforeEach(() => clearEnvPassthrough())

  test('initially empty', () => {
    expect(getAllPassthrough().size).toBe(0)
  })

  test('register and check', () => {
    registerEnvPassthrough('MY_API_KEY')
    expect(isEnvPassthrough('MY_API_KEY')).toBe(true)
    expect(isEnvPassthrough('OTHER')).toBe(false)
  })

  test('clear removes all', () => {
    registerEnvPassthrough('A')
    registerEnvPassthrough('B')
    clearEnvPassthrough()
    expect(getAllPassthrough().size).toBe(0)
  })

  test('getAllPassthrough returns copy', () => {
    registerEnvPassthrough('X')
    const set = getAllPassthrough()
    set.add('Y')
    expect(isEnvPassthrough('Y')).toBe(false)
  })
})
