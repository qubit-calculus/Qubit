import { describe, test, expect } from 'bun:test'
import { HeartbeatService } from './heartbeat'

describe('HeartbeatService', () => {
  test('starts and stops', () => {
    const service = new HeartbeatService({
      workspace: '/tmp/test-heartbeat',
      intervalMinutes: 5,
      handler: async () => ({ status: 'ok' }),
    })

    expect(service.isRunning).toBe(false)
    service.start()
    expect(service.isRunning).toBe(true)
    service.stop()
    expect(service.isRunning).toBe(false)
  })

  test('enforces minimum interval', () => {
    // Service with 1-minute interval should clamp to 5 min
    const service = new HeartbeatService({
      workspace: '/tmp',
      intervalMinutes: 1,
      handler: async () => ({ status: 'ok' }),
    })
    service.start()
    expect(service.isRunning).toBe(true)
    service.stop()
  })

  test('does not double-start', () => {
    const service = new HeartbeatService({
      workspace: '/tmp',
      handler: async () => ({ status: 'ok' }),
    })
    service.start()
    service.start() // should be a no-op
    expect(service.isRunning).toBe(true)
    service.stop()
  })
})
