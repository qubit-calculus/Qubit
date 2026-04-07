import { OpenAIProvider } from '../openai/index.js'
import type { QueryOptions, StreamChunk } from '@qubit/core'
import type { ProviderAdapter } from '@qubit/core'

// ─── Google Gemini Provider ───────────────────────────────────────────────────
// Uses the OpenAI-compatible Gemini endpoint for simplicity.

export class GoogleProvider implements ProviderAdapter {
  readonly name = 'google'
  private readonly openai: OpenAIProvider

  constructor(apiKey: string, apiBase = 'https://generativelanguage.googleapis.com/v1beta/openai') {
    this.openai = new OpenAIProvider(apiKey, apiBase, 'google')
  }

  query(options: QueryOptions): AsyncGenerator<StreamChunk> {
    return this.openai.query(options)
  }
}
