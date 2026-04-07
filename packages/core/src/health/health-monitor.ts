/**
 * Health monitoring with check aggregation and status-change notification.
 * Transcribed from: srcodes/picoclaw/pkg/health/server.go (lines 14-250)
 *
 * Adapts the Go health server pattern to a pure in-process monitor.
 * R-05: Health check functions are injected as callbacks (no direct I/O).
 * R-03: Single class, under 120 lines.
 */

export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy'

export interface HealthCheck {
  name: string
  status: HealthStatus
  message?: string
  timestamp: Date
}

export interface HealthCheckResult {
  ok: boolean
  message?: string
}

/** Callback type for health check functions (R-05). */
export type CheckFn = () => HealthCheckResult | Promise<HealthCheckResult>

/** Callback for status changes (R-05). */
export type OnStatusChange = (previous: HealthStatus, current: HealthStatus) => void

export interface StatusResponse {
  status: HealthStatus
  uptime: string
  checks: Record<string, HealthCheck>
}

export class HealthMonitor {
  private checks = new Map<string, { fn: CheckFn; result: HealthCheck }>()
  private startTime = new Date()
  private currentStatus: HealthStatus = 'healthy'
  private statusListeners: OnStatusChange[] = []

  /** Register a named health check with a callback. Mirrors health.Server.RegisterCheck. */
  registerCheck(name: string, fn: CheckFn): void {
    this.checks.set(name, {
      fn,
      result: { name, status: 'healthy', timestamp: new Date() },
    })
  }

  /** Subscribe to status changes. */
  onStatusChange(listener: OnStatusChange): void {
    this.statusListeners.push(listener)
  }

  /** Run all registered checks and update aggregate status. */
  async check(): Promise<StatusResponse> {
    for (const [name, entry] of this.checks) {
      try {
        const result = await entry.fn()
        entry.result = {
          name,
          status: result.ok ? 'healthy' : 'unhealthy',
          message: result.message,
          timestamp: new Date(),
        }
      } catch (err) {
        entry.result = {
          name,
          status: 'unhealthy',
          message: err instanceof Error ? err.message : String(err),
          timestamp: new Date(),
        }
      }
    }

    const newStatus = this.aggregateStatus()
    const previousStatus = this.currentStatus
    this.currentStatus = newStatus

    if (previousStatus !== newStatus) {
      for (const listener of this.statusListeners) {
        listener(previousStatus, newStatus)
      }
    }

    return this.getStatus()
  }

  /** Get current status without re-running checks. */
  getStatus(): StatusResponse {
    const checks: Record<string, HealthCheck> = {}
    for (const [name, entry] of this.checks) {
      checks[name] = { ...entry.result }
    }

    const uptimeMs = Date.now() - this.startTime.getTime()
    return {
      status: this.currentStatus,
      uptime: formatUptime(uptimeMs),
      checks,
    }
  }

  /** Aggregate individual check statuses. Mirrors picoclaw readyHandler logic. */
  private aggregateStatus(): HealthStatus {
    if (this.checks.size === 0) return 'healthy'

    let hasUnhealthy = false
    let hasDegraded = false

    for (const [, entry] of this.checks) {
      if (entry.result.status === 'unhealthy') hasUnhealthy = true
      if (entry.result.status === 'degraded') hasDegraded = true
    }

    if (hasUnhealthy) return 'unhealthy'
    if (hasDegraded) return 'degraded'
    return 'healthy'
  }
}

function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  if (hours > 0) return `${hours}h${minutes % 60}m${seconds % 60}s`
  if (minutes > 0) return `${minutes}m${seconds % 60}s`
  return `${seconds}s`
}
