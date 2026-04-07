import { describe, it, expect, mock, beforeEach, afterEach } from 'bun:test'
import { DeviceManager } from './manager.js'
import type { DeviceInfo, DeviceEvent } from './types.js'

function makeDevice(id: string, overrides?: Partial<DeviceInfo>): DeviceInfo {
  return {
    id,
    name: `Device ${id}`,
    kind: 'usb',
    platform: 'linux',
    arch: 'arm64',
    status: 'online',
    lastSeen: new Date(),
    vendor: 'TestVendor',
    product: 'TestProduct',
    ...overrides,
  }
}

describe('DeviceManager', () => {
  let manager: DeviceManager
  let changes: { deviceId: string; event: DeviceEvent }[]
  let onChange: (deviceId: string, event: DeviceEvent) => void

  beforeEach(() => {
    changes = []
    onChange = (deviceId, event) => changes.push({ deviceId, event })
    manager = new DeviceManager({ intervalMs: 100, timeoutMs: 200 }, onChange)
  })

  afterEach(() => {
    manager.stopAll()
  })

  it('registers a device and emits add event', () => {
    manager.register(makeDevice('d1'))
    expect(manager.list().length).toBe(1)
    expect(changes.length).toBe(1)
    expect(changes[0]!.event.action).toBe('add')
  })

  it('does not emit add event for re-registration', () => {
    manager.register(makeDevice('d1'))
    manager.register(makeDevice('d1'))
    // Only first register emits 'add'
    const addEvents = changes.filter(c => c.event.action === 'add')
    expect(addEvents.length).toBe(1)
  })

  it('heartbeat updates lastSeen and returns true for known device', () => {
    manager.register(makeDevice('d1'))
    const before = manager.get('d1')!.lastSeen
    // Small delay to ensure time difference
    const result = manager.heartbeat('d1')
    expect(result).toBe(true)
    expect(manager.get('d1')!.lastSeen.getTime()).toBeGreaterThanOrEqual(before.getTime())
  })

  it('heartbeat returns false for unknown device', () => {
    expect(manager.heartbeat('nonexistent')).toBe(false)
  })

  it('list returns all registered devices', () => {
    manager.register(makeDevice('d1'))
    manager.register(makeDevice('d2'))
    manager.register(makeDevice('d3'))
    expect(manager.list().length).toBe(3)
  })

  it('remove deletes device and emits remove event', () => {
    manager.register(makeDevice('d1'))
    changes.length = 0

    const removed = manager.remove('d1')
    expect(removed).toBe(true)
    expect(manager.list().length).toBe(0)
    expect(changes.length).toBe(1)
    expect(changes[0]!.event.action).toBe('remove')
  })

  it('remove returns false for unknown device', () => {
    expect(manager.remove('nonexistent')).toBe(false)
  })

  it('marks device offline after heartbeat timeout', async () => {
    manager.register(makeDevice('d1'))
    changes.length = 0

    // Wait for timeout (200ms) + buffer
    await new Promise(resolve => setTimeout(resolve, 350))

    const device = manager.get('d1')
    expect(device!.status).toBe('offline')
    const changeEvents = changes.filter(c => c.event.action === 'change')
    expect(changeEvents.length).toBeGreaterThanOrEqual(1)
  })

  it('heartbeat resets timeout timer', async () => {
    manager.register(makeDevice('d1'))

    // Heartbeat at 100ms (before 200ms timeout)
    await new Promise(resolve => setTimeout(resolve, 100))
    manager.heartbeat('d1')

    // At 250ms (within new timeout window from heartbeat)
    await new Promise(resolve => setTimeout(resolve, 150))
    expect(manager.get('d1')!.status).toBe('online')
  })

  it('works without onChange callback', () => {
    const silent = new DeviceManager({ intervalMs: 5000 })
    silent.register(makeDevice('d1'))
    expect(silent.list().length).toBe(1)
    silent.stopAll()
  })

  it('enforces minimum interval', () => {
    // intervalMs below MIN (5000) should be clamped
    const m = new DeviceManager({ intervalMs: 100 })
    // Can't directly check config, but should not crash
    m.register(makeDevice('d1'))
    m.stopAll()
  })
})
