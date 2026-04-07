import { describe, it, expect, mock } from 'bun:test'
import { HealthMonitor } from './health-monitor.js'
import type { HealthStatus } from './health-monitor.js'

describe('HealthMonitor', () => {
  it('starts healthy with no checks', async () => {
    const monitor = new HealthMonitor()
    const status = await monitor.check()
    expect(status.status).toBe('healthy')
    expect(Object.keys(status.checks).length).toBe(0)
  })

  it('reports healthy when all checks pass', async () => {
    const monitor = new HealthMonitor()
    monitor.registerCheck('memory', () => ({ ok: true, message: 'OK' }))
    monitor.registerCheck('db', () => ({ ok: true }))

    const status = await monitor.check()
    expect(status.status).toBe('healthy')
    expect(status.checks['memory']!.status).toBe('healthy')
    expect(status.checks['db']!.status).toBe('healthy')
  })

  it('reports unhealthy when any check fails', async () => {
    const monitor = new HealthMonitor()
    monitor.registerCheck('memory', () => ({ ok: true }))
    monitor.registerCheck('db', () => ({ ok: false, message: 'Connection refused' }))

    const status = await monitor.check()
    expect(status.status).toBe('unhealthy')
    expect(status.checks['db']!.status).toBe('unhealthy')
    expect(status.checks['db']!.message).toBe('Connection refused')
  })

  it('handles async check functions', async () => {
    const monitor = new HealthMonitor()
    monitor.registerCheck('provider', async () => {
      return { ok: true, message: 'Reachable' }
    })

    const status = await monitor.check()
    expect(status.status).toBe('healthy')
    expect(status.checks['provider']!.message).toBe('Reachable')
  })

  it('catches check function errors as unhealthy', async () => {
    const monitor = new HealthMonitor()
    monitor.registerCheck('broken', () => {
      throw new Error('check crashed')
    })

    const status = await monitor.check()
    expect(status.status).toBe('unhealthy')
    expect(status.checks['broken']!.message).toBe('check crashed')
  })

  it('fires onStatusChange when status transitions', async () => {
    const monitor = new HealthMonitor()
    const transitions: { prev: HealthStatus; curr: HealthStatus }[] = []
    monitor.onStatusChange((prev, curr) => transitions.push({ prev, curr }))

    let isHealthy = true
    monitor.registerCheck('flaky', () => ({ ok: isHealthy }))

    // First check: healthy (initial state matches)
    await monitor.check()
    expect(transitions.length).toBe(0)

    // Second check: become unhealthy
    isHealthy = false
    await monitor.check()
    expect(transitions.length).toBe(1)
    expect(transitions[0]!.prev).toBe('healthy')
    expect(transitions[0]!.curr).toBe('unhealthy')

    // Third check: recover
    isHealthy = true
    await monitor.check()
    expect(transitions.length).toBe(2)
    expect(transitions[1]!.prev).toBe('unhealthy')
    expect(transitions[1]!.curr).toBe('healthy')
  })

  it('does not fire onStatusChange when status is unchanged', async () => {
    const monitor = new HealthMonitor()
    const listener = mock((_p: HealthStatus, _c: HealthStatus) => {})
    monitor.onStatusChange(listener)
    monitor.registerCheck('stable', () => ({ ok: true }))

    await monitor.check()
    await monitor.check()
    await monitor.check()
    expect(listener).not.toHaveBeenCalled()
  })

  it('getStatus returns current state without re-running checks', async () => {
    const monitor = new HealthMonitor()
    let callCount = 0
    monitor.registerCheck('counted', () => {
      callCount++
      return { ok: true }
    })

    await monitor.check()
    expect(callCount).toBe(1)

    const status = monitor.getStatus()
    expect(status.status).toBe('healthy')
    expect(callCount).toBe(1) // Not incremented by getStatus
  })

  it('reports uptime in status response', async () => {
    const monitor = new HealthMonitor()
    const status = await monitor.check()
    expect(status.uptime).toBeDefined()
    expect(status.uptime).toMatch(/^\d+/)
  })
})
