import { OpenAIProvider } from '../openai/index.js'
import type { QueryOptions, StreamChunk } from '@qubit/core'
import type { ProviderAdapter } from '@qubit/core'

// ─── OpenRouter Provider ──────────────────────────────────────────────────────
// Connects to 200+ models via OpenRouter's unified API.

export class OpenRouterProvider implements ProviderAdapter {
  readonly name = 'openrouter'
  private readonly openai: OpenAIProvider

  constructor(apiKey: string) {
    this.openai = new OpenAIProvider(apiKey, 'https://openrouter.ai/api/v1', 'openrouter')
  }

  query(options: QueryOptions): AsyncGenerator<StreamChunk> {
    return this.openai.query(options)
  }
}
