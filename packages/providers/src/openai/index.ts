import type { QueryOptions, StreamChunk } from '@qubit/core'
import type { ProviderAdapter } from '@qubit/core'
import { Pool } from 'undici'

// ─── OpenAI Provider ──────────────────────────────────────────────────────────
// Compatible with OpenAI API + OpenRouter + any OpenAI-compatible endpoint.
// Uses undici.Pool for persistent HTTP/2 connections.

export class OpenAIProvider implements ProviderAdapter {
  readonly name: string
  private readonly pool: Pool

  constructor(
    private readonly apiKey: string,
    private readonly apiBase = 'https://api.openai.com/v1',
    name = 'openai',
  ) {
    this.name = name
    this.pool = new Pool(new URL(this.apiBase).origin, {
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
      max_completion_tokens: options.maxTokens ?? options.model.maxOutput,
      messages: [
        ...(options.systemPrompt ? [{ role: 'system', content: options.systemPrompt }] : []),
        ...options.messages.map((m) => ({ role: m.role, content: m.content })),
      ],
      tools: options.tools?.map((t) => ({
        type: 'function',
        function: { name: t.name, description: t.description, parameters: t.inputSchema },
      })),
      stream: true,
      stream_options: { include_usage: true },
    }

    const urlPath = new URL(this.apiBase).pathname + '/chat/completions'

    const resp = await this.pool.request({
      path: urlPath,
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: options.signal ?? undefined,
    })

    if (resp.statusCode >= 400) {
      const errBody = await resp.body.text()
      yield { type: 'error', message: `OpenAI API error ${resp.statusCode}: ${errBody}`, retryable: resp.statusCode >= 500 }
      return
    }

    let buffer = ''
    const toolBufs = new Map<number, { id: string; name: string; args: string }>()

    for await (const chunk of resp.body) {
      buffer += chunk.toString()
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue
        const data = line.slice(6)
        if (data === '[DONE]') { yield { type: 'done' }; return }

        let parsed: Record<string, unknown>
        try { parsed = JSON.parse(data) as Record<string, unknown> } catch { continue }

        // Usage
        const usage = parsed['usage'] as Record<string, number> | null
        if (usage) {
          yield {
            type: 'usage',
            data: {
              inputTokens: usage['prompt_tokens'] ?? 0,
              outputTokens: usage['completion_tokens'] ?? 0,
            },
          }
        }

        const choices = parsed['choices'] as Array<Record<string, unknown>> | undefined
        if (!choices?.length) continue
        const delta = choices[0]!['delta'] as Record<string, unknown>

        // Text
        if (typeof delta['content'] === 'string') {
          yield { type: 'text', delta: delta['content'] }
        }

        // Tool calls
        const toolCalls = delta['tool_calls'] as Array<Record<string, unknown>> | undefined
        if (toolCalls) {
          for (const tc of toolCalls) {
            const idx = tc['index'] as number
            const fn = tc['function'] as Record<string, string> | undefined
            if (!toolBufs.has(idx)) {
              toolBufs.set(idx, { id: tc['id'] as string ?? '', name: fn?.['name'] ?? '', args: '' })
            }
            const buf = toolBufs.get(idx)!
            if (tc['id']) buf.id = tc['id'] as string
            if (fn?.['name']) buf.name = fn['name']
            if (fn?.['arguments']) buf.args += fn['arguments']
          }
        }

        // Finish
        const finishReason = choices[0]!['finish_reason'] as string | null
        if (finishReason === 'tool_calls') {
          for (const [, buf] of toolBufs) {
            yield { type: 'tool_use', id: buf.id, name: buf.name, inputJson: buf.args }
          }
          toolBufs.clear()
        }
      }
    }
    yield { type: 'done' }
  }

  async close(): Promise<void> {
    await this.pool.close()
  }
}
