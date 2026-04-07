import { describe, expect, test, beforeEach } from 'bun:test'
import { setInterrupt, isInterrupted, getInterruptSignal } from './interrupt.js'

describe('interrupt', () => {
  beforeEach(() => setInterrupt(false))

  test('initially not interrupted', () => {
    expect(isInterrupted()).toBe(false)
  })

  test('setInterrupt(true) sets interrupted state', () => {
    setInterrupt(true)
    expect(isInterrupted()).toBe(true)
  })

  test('setInterrupt(false) clears interrupted state', () => {
    setInterrupt(true)
    setInterrupt(false)
    expect(isInterrupted()).toBe(false)
  })

  test('getInterruptSignal returns AbortSignal', () => {
    const signal = getInterruptSignal()
    expect(signal).toBeInstanceOf(AbortSignal)
    expect(signal.aborted).toBe(false)
    setInterrupt(true)
    expect(signal.aborted).toBe(true)
  })
})
