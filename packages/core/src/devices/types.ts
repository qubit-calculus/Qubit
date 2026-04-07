/**
 * Device type definitions.
 * Transcribed from: srcodes/picoclaw/pkg/devices/events/events.go (lines 11-37)
 * and srcodes/picoclaw/pkg/devices/service.go (lines 17-31)
 */

export type DeviceAction = 'add' | 'remove' | 'change'
export type DeviceKind = 'usb' | 'bluetooth' | 'pci' | 'generic'
export type DeviceStatus = 'online' | 'offline' | 'degraded'

export interface DeviceInfo {
  id: string
  name: string
  kind: DeviceKind
  platform: string
  arch: string
  status: DeviceStatus
  lastSeen: Date
  vendor?: string
  product?: string
  serial?: string
  capabilities?: string
  metadata?: Record<string, string>
}

export interface DeviceEvent {
  action: DeviceAction
  kind: DeviceKind
  deviceId: string
  vendor: string
  product: string
  serial?: string
  capabilities?: string
  raw?: Record<string, string>
}

export interface HeartbeatConfig {
  /** Heartbeat interval in milliseconds (min: 5000) */
  intervalMs: number
  /** Timeout before marking device offline (default: 3x interval) */
  timeoutMs?: number
}

/** Callback for status-change notifications (R-05: decoupled I/O). */
export type OnDeviceChange = (deviceId: string, event: DeviceEvent) => void
