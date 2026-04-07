import type { CompactionResult } from './compact.js'

export function isReactiveOnlyMode(): boolean {
  return false
}

export async function tryReactiveCompact(
  _input: unknown,
): Promise<CompactionResult | null> {
  return null
}

export async function reactiveCompactOnPromptTooLong(
  _messages: unknown,
  _cacheSafeParams: unknown,
  _options: unknown,
): Promise<
  | {
      ok: true
      result: CompactionResult
    }
  | {
      ok: false
      reason: 'error'
    }
> {
  return {
    ok: false,
    reason: 'error',
  }
}