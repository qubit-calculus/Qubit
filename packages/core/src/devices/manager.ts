/**
 * Device registration, heartbeat tracking, and lifecycle management.
 * Transcribed from: srcodes/picoclaw/pkg/devices/service.go (lines 17-155)
 * and srcodes/picoclaw/pkg/heartbeat/service.go (lines 27-66, heartbeat interval logic)
 *
 * R-05: All I/O goes through OnDeviceChange callback, no direct network/disk.
 * R-03: Single class, in-memory store (LanceDB deferred).
 */

import type {
  DeviceInfo,
  DeviceEvent,
  DeviceStatus,
  HeartbeatConfig,
  OnDeviceChange,
} from './types.js'

const MIN_INTERVAL_MS = 5_000
const DEFAULT_INTERVAL_MS = 30_000

export class DeviceManager {
  private devices = new Map<string, DeviceInfo>()
  private timers = new Map<string, ReturnType<typeof setTimeout>>()
  private onChange: OnDeviceChange | null
  private heartbeatConfig: HeartbeatConfig

  constructor(
    config?: Partial<HeartbeatConfig>,
    onChange?: OnDeviceChange,
  ) {
    const intervalMs = Math.max(config?.intervalMs ?? DEFAULT_INTERVAL_MS, MIN_INTERVAL_MS)
    this.heartbeatConfig = {
      intervalMs,
      timeoutMs: config?.timeoutMs ?? intervalMs * 3,
    }
    this.onChange = onChange ?? null
  }

  /** Register a new device or update an existing one. */
  register(device: DeviceInfo): void {
    const existing = this.devices.get(device.id)
    this.devices.set(device.id, {
      ...device,
      status: 'online',
      lastSeen: new Date(),
    })
    this.resetTimeout(device.id)

    if (!existing) {
      this.notify(device.id, {
        action: 'add',
        kind: device.kind,
        deviceId: device.id,
        vendor: device.vendor ?? '',
        product: device.product ?? '',
        serial: device.serial,
        capabilities: device.capabilities,
      })
    }
  }

  /** Process a heartbeat ping; updates lastSeen and resets timeout. */
  heartbeat(deviceId: string): boolean {
    const device = this.devices.get(deviceId)
    if (!device) return false

    device.lastSeen = new Date()
    device.status = 'online'
    this.resetTimeout(deviceId)
    return true
  }

  /** List all registered devices. */
  list(): DeviceInfo[] {
    return Array.from(this.devices.values())
  }

  /** Get a single device by ID. */
  get(deviceId: string): DeviceInfo | undefined {
    return this.devices.get(deviceId)
  }

  /** Remove a device and clear its timeout timer. */
  remove(deviceId: string): boolean {
    const device = this.devices.get(deviceId)
    if (!device) return false

    this.clearTimer(deviceId)
    this.devices.delete(deviceId)

    this.notify(deviceId, {
      action: 'remove',
      kind: device.kind,
      deviceId,
      vendor: device.vendor ?? '',
      product: device.product ?? '',
    })
    return true
  }

  /** Stop all heartbeat timers. Mirrors picoclaw Service.Stop(). */
  stopAll(): void {
    for (const [id] of this.timers) {
      this.clearTimer(id)
    }
  }

  // ── Private helpers ────────────────────────────────────────────────

  private resetTimeout(deviceId: string): void {
    this.clearTimer(deviceId)
    const timeoutMs = this.heartbeatConfig.timeoutMs!
    this.timers.set(
      deviceId,
      setTimeout(() => this.markOffline(deviceId), timeoutMs),
    )
  }

  private markOffline(deviceId: string): void {
    const device = this.devices.get(deviceId)
    if (!device || device.status === 'offline') return

    device.status = 'offline'
    this.notify(deviceId, {
      action: 'change',
      kind: device.kind,
      deviceId,
      vendor: device.vendor ?? '',
      product: device.product ?? '',
    })
  }

  private clearTimer(deviceId: string): void {
    const timer = this.timers.get(deviceId)
    if (timer) {
      clearTimeout(timer)
      this.timers.delete(deviceId)
    }
  }

  private notify(deviceId: string, event: DeviceEvent): void {
    if (this.onChange) this.onChange(deviceId, event)
  }
}
