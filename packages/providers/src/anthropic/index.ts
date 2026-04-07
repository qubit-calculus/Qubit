import type { QueryOptions, StreamChunk } from '@qubit/core'
import type { ProviderAdapter } from '@qubit/core'
import { Pool } from 'undici'

// ─── Anthropic Provider ───────────────────────────────────────────────────────
// Streaming HTTP/2 adapter for the Anthropic Claude API.
// Uses undici.Pool for persistent connections to eliminate TLS handshake drag.
// Reference: claude-code-main/src/bridge/replBridge.ts — keep-alive frames every 30s.

export class AnthropicProvider implements ProviderAdapter {
  readonly name = 'anthropic'
  private readonly pool: Pool

  constructor(private readonly apiKey: string, private readonly apiBase = 'https://api.anthropic.com') {
    this.pool = new Pool(this.apiBase, {
      pipelining: 1,
      connections: 4,
      keepAliveTimeout: 60_000,
      keepAliveMaxTimeout: 120_000,
      allowH2: true,
    })
  }

  async *query(options: QueryOptions): AsyncGenerator<StreamChunk> {
    const body = {
      model: options.model.id,
      max_tokens: options.maxTokens ?? options.model.maxOutput,
      messages: options.messages.map((m) => ({
        role: m.role === 'tool' ? 'user' : m.role,
        content: m.content,
      })),
      system: options.systemPrompt,
      tools: options.tools?.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: t.inputSchema,
      })),
      stream: true,
    }

    const resp = await this.pool.request({
      path: '/v1/messages',
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-beta': 'extended-cache-ttl-2025-04-11',
      },
      body: JSON.stringify(body),
      signal: options.signal ?? undefined,
    })

    if (resp.statusCode >= 400) {
      const errBody = await resp.body.text()
      yield { type: 'error', message: `Anthropic API error ${resp.statusCode}: ${errBody}`, retryable: resp.statusCode >= 500 }
      return
    }

    let buffer = ''
    let currentToolId = ''
    let currentToolName = ''
    let toolInputBuf = ''

    for await (const chunk of resp.body) {
      buffer += chunk.toString()
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue
        const data = line.slice(6)
        if (data === '[DONE]') { yield { type: 'done' }; return }

        let event: Record<string, unknown>
        try { event = JSON.parse(data) as Record<string, unknown> } catch { continue }

        const evType = event['type'] as string

        if (evType === 'content_block_delta') {
          const delta = event['delta'] as Record<string, unknown>
          if (delta['type'] === 'text_delta') {
            yield { type: 'text', delta: delta['text'] as string }
          } else if (delta['type'] === 'input_json_delta') {
            toolInputBuf += delta['partial_json'] as string
          }
        } else if (evType === 'content_block_start') {
          const block = event['content_block'] as Record<string, unknown>
          if (block['type'] === 'tool_use') {
            currentToolId = block['id'] as string
            currentToolName = block['name'] as string
            toolInputBuf = ''
          }
        } else if (evType === 'content_block_stop') {
          if (currentToolId) {
            yield { type: 'tool_use', id: currentToolId, name: currentToolName, inputJson: toolInputBuf }
            currentToolId = ''
            toolInputBuf = ''
          }
        } else if (evType === 'message_delta') {
          const usage = (event['usage'] as Record<string, number> | undefined)
          if (usage) {
            yield {
              type: 'usage',
              data: {
                inputTokens: (event['usage'] as Record<string, number>)['input_tokens'] ?? 0,
                outputTokens: usage['output_tokens'] ?? 0,
                cacheReadTokens: usage['cache_read_input_tokens'],
                cacheWriteTokens: usage['cache_creation_input_tokens'],
              },
            }
          }
        }
      }
    }

    yield { type: 'done' }
  }

  async close(): Promise<void> {
    await this.pool.close()
  }
}
