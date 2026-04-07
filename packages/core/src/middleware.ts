import type { TypedEffect } from './effect.js'
import type { QueryOptions } from './types/index.js'

// ─── Request-Level Middleware ────────────────────────────────────────────────
// Encapsulates operations strictly wrapping LLM Provider events (e.g., Anthropic/OpenAI)
// Used for Retry loops, Provider-tier rate limiting, and Token Budget tracking.
export type NextRequest = (options: QueryOptions) => AsyncGenerator<TypedEffect, void, unknown>
export type RequestMiddleware = (options: QueryOptions, next: NextRequest) => AsyncGenerator<TypedEffect, void, unknown>

// ─── Session-Level Middleware ────────────────────────────────────────────────
// Encapsulates heavy persistent systems outside the Event Loop Hot-Path.
// Used for Long-lived Telemetry, Agent Learning-Hooks, and WebSocket Streams.
export type NextSession = () => Promise<void>
export type SessionMiddleware = (next: NextSession) => Promise<void>

export class Pipeline {
  static composeRequests(middlewares: RequestMiddleware[], fallback: NextRequest): NextRequest {
    return middlewares.reduceRight((nextHandler, middleware) => {
      return async function* (options: QueryOptions) {
        yield* middleware(options, nextHandler)
      }
    }, fallback)
  }

  static composeSessions(middlewares: SessionMiddleware[], fallback: NextSession): NextSession {
    return middlewares.reduceRight((nextHandler, middleware) => {
      return async () => {
        await middleware(nextHandler)
      }
    }, fallback)
  }
}
