import { OpenAIProvider } from '../openai/index.js'
import type { QueryOptions, StreamChunk } from '@qubit/core'
import type { ProviderAdapter } from '@qubit/core'

// ─── Ollama Provider ──────────────────────────────────────────────────────────
// Connects to local Ollama models.

export class OllamaProvider implements ProviderAdapter {
  readonly name = 'ollama'
  private readonly openai: OpenAIProvider

  constructor(baseUrl = 'http://localhost:11434/v1') {
    this.openai = new OpenAIProvider('ollama', baseUrl, 'ollama')
  }

  query(options: QueryOptions): AsyncGenerator<StreamChunk> {
    return this.openai.query(options)
  }
}
