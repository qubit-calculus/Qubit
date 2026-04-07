/**
 * Health check server — ported from picoclaw/pkg/health/
 * Provides /health and /ready endpoints for K8s probes.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export interface HealthCheck {
  name: string
  status: 'pass' | 'fail'
  message?: string
  timestamp: number
}

export type CheckFn = () => HealthCheck | Promise<HealthCheck>

export interface StatusResponse {
  status: string
  uptime: number
  checks?: HealthCheck[]
}

// ── Server ───────────────────────────────────────────────────────────────────

export class HealthServer {
  private ready = false
  private checks = new Map<string, CheckFn>()
  private reloadFn?: () => Promise<void>
  private startTime = Date.now()
  private server?: ReturnType<typeof Bun.serve>

  constructor(
    private host: string,
    private port: number,
    private bearerToken?: string,
  ) {}

  /** Register a named health check */
  registerCheck(name: string, fn: CheckFn): void {
    this.checks.set(name, fn)
  }

  /** Set the reload callback (for POST /reload) */
  setReloadFunc(fn: () => Promise<void>): void {
    this.reloadFn = fn
  }

  /** Mark server ready / not-ready */
  setReady(ready: boolean): void {
    this.ready = ready
  }

  /** Start the HTTP health server */
  start(): void {
    this.startTime = Date.now()
    this.server = Bun.serve({
      hostname: this.host,
      port: this.port,
      fetch: (req) => this.handleRequest(req),
    })
  }

  /** Stop the server */
  stop(): void {
    this.server?.stop()
  }

  private async handleRequest(req: Request): Promise<Response> {
    const url = new URL(req.url)

    if (req.method === 'GET' && url.pathname === '/health') {
      return this.handleHealth()
    }
    if (req.method === 'GET' && url.pathname === '/ready') {
      return this.handleReady()
    }
    if (req.method === 'POST' && url.pathname === '/reload') {
      return this.handleReload(req)
    }

    return new Response('Not Found', { status: 404 })
  }

  private handleHealth(): Response {
    const body: StatusResponse = {
      status: 'ok',
      uptime: Date.now() - this.startTime,
    }
    return Response.json(body)
  }

  private async handleReady(): Promise<Response> {
    const results: HealthCheck[] = []
    for (const [, fn] of this.checks) {
      results.push(await fn())
    }

    const allPass = this.ready && results.every((c) => c.status === 'pass')
    const body: StatusResponse = {
      status: allPass ? 'ok' : 'degraded',
      uptime: Date.now() - this.startTime,
      checks: results,
    }
    return Response.json(body, { status: allPass ? 200 : 503 })
  }

  private async handleReload(req: Request): Promise<Response> {
    if (!this.reloadFn) {
      return new Response('Reload not configured', { status: 503 })
    }

    if (this.bearerToken) {
      const auth = req.headers.get('authorization')
      if (auth !== `Bearer ${this.bearerToken}`) {
        return new Response('Unauthorized', { status: 401 })
      }
    }

    await this.reloadFn()
    return Response.json({ status: 'reloaded' })
  }
}

// ── Factory ──────────────────────────────────────────────────────────────────

export function createHealthServer(
  host = '0.0.0.0',
  port = 8081,
  token?: string,
): HealthServer {
  return new HealthServer(host, port, token)
}
