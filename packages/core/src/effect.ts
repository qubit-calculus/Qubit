import type { UsageStats } from './types/index.js'

export type TypedEffect =
  | { type: 'EmitTokens'; delta: string }
  | { type: 'CallTool'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'Log'; level: 'info' | 'warn' | 'error'; message: string }
  | { type: 'UpdateMemory'; context: string }
  | { type: 'Usage'; stats: UsageStats }
  | { type: 'WaitForResult' } // Interpreter injects tool results
  | { type: 'Done' }
  | { type: 'Error'; message: string; retryable: boolean }
  // Ensemble Brain effects (Phase 1)
  | { type: 'CallCritic'; traceId: string; workerOutput: string; criticModelId?: string }
  | { type: 'CallDistiller'; traceId: string; workerOutput: string; criticVerdict: unknown }
