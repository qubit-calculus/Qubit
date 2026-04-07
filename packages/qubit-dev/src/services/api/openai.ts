/**
 * OpenAI-compatible provider query path.
 *
 * Follows Hermes's exact pattern: dual SDK paths — Anthropic SDK for
 * anthropic_messages, OpenAI SDK for chat_completions.
 *
 * This module handles ALL OpenAI-compatible providers:
 * - OpenAI (api.openai.com)
 * - Ollama (localhost:11434)
 * - OpenRouter (openrouter.ai)
 * - Google Gemini (generativelanguage.googleapis.com)
 * - Groq, DeepSeek, Mistral, Together, etc.
 *
 * Ported from: srcodes/hermes-agent/run_agent.py lines 4090-4610
 * Format conversion from: srcodes/hermes-agent/agent/anthropic_adapter.py
 */

import OpenAI from 'openai'
import { randomUUID } from 'crypto'
import type { Message, AssistantMessage, StreamEvent, SystemAPIErrorMessage } from '../../types/message.js'
import type { Tool, Tools } from '../../Tool.js'
import type { Options } from './claude.js'

// Provider → base URL mapping (same as Hermes PROVIDER_REGISTRY)
const PROVIDER_BASE_URLS: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  ollama: 'http://localhost:11434/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  google: 'https://generativelanguage.googleapis.com/v1beta/openai',
  groq: 'https://api.groq.com/openai/v1',
  deepseek: 'https://api.deepseek.com/v1',
  mistral: 'https://api.mistral.ai/v1',
  together: 'https://api.together.xyz/v1',
  xai: 'https://api.x.ai/v1',
  fireworks: 'https://api.fireworks.ai/inference/v1',
}

// Default model per provider
const PROVIDER_DEFAULT_MODELS: Record<string, string> = {
  openai: 'gpt-4o',
  ollama: 'llama3.2',
  openrouter: 'anthropic/claude-sonnet-4-20250514',
  google: 'gemini-2.5-flash',
  groq: 'llama-3.3-70b-versatile',
  deepseek: 'deepseek-chat',
  mistral: 'mistral-large-latest',
  together: 'meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo',
  xai: 'grok-3',
  fireworks: 'accounts/fireworks/models/llama-v3p1-70b-instruct',
}

let _openaiClient: OpenAI | null = null

export function createOpenAIClient(apiKey: string | null, baseUrl: string, provider: string): OpenAI {
  // Ollama and local providers don't need API keys
  const key = apiKey || (provider === 'ollama' ? 'ollama' : 'not-set')

  _openaiClient = new OpenAI({
    apiKey: key,
    baseURL: baseUrl,
    // Don't timeout for slow local models (Ollama)
    timeout: provider === 'ollama' ? 600_000 : 120_000,
  })

  return _openaiClient
}

export function getOpenAIClient(): OpenAI | null {
  return _openaiClient
}

// Convert internal messages to OpenAI chat format
// Ported from: srcodes/hermes-agent/agent/anthropic_adapter.py convert_messages_to_anthropic (REVERSED)
function convertMessagesToOpenAI(
  messages: Message[],
  systemPrompt: string | Array<{ type: string; text: string }>,
): Array<OpenAI.Chat.Completions.ChatCompletionMessageParam> {
  const result: Array<OpenAI.Chat.Completions.ChatCompletionMessageParam> = []

  // System prompt first
  if (systemPrompt) {
    const systemText = typeof systemPrompt === 'string'
      ? systemPrompt
      : systemPrompt.map(b => b.text).join('\n')
    if (systemText) {
      result.push({ role: 'system', content: systemText })
    }
  }

  for (const msg of messages) {
    if (msg.type === 'user') {
      const content = msg.message?.content
      if (typeof content === 'string') {
        result.push({ role: 'user', content })
      } else if (Array.isArray(content)) {
        // Convert content blocks
        const parts: Array<OpenAI.Chat.Completions.ChatCompletionContentPart> = []
        for (const block of content) {
          if (block.type === 'text') {
            parts.push({ type: 'text', text: block.text || '' })
          } else if (block.type === 'image') {
            parts.push({
              type: 'image_url',
              image_url: { url: block.source?.data ? `data:${block.source.media_type};base64,${block.source.data}` : '' },
            })
          } else if (block.type === 'tool_result') {
            // Tool results in user messages — convert to tool role message
            const toolContent = typeof block.content === 'string'
              ? block.content
              : Array.isArray(block.content)
                ? block.content.map((b: any) => b.text || '').join('\n')
                : JSON.stringify(block.content) || '(no output)'
            result.push({
              role: 'tool' as const,
              tool_call_id: block.tool_use_id || 'unknown',
              content: toolContent || '(no output)',
            })
            continue // Don't add to parts
          }
        }
        if (parts.length > 0) {
          result.push({ role: 'user', content: parts })
        }
      }
    } else if (msg.type === 'assistant') {
      const content = msg.message?.content
      if (!content) continue

      if (typeof content === 'string') {
        result.push({ role: 'assistant', content })
        continue
      }

      // Build assistant message with potential tool calls
      let textParts = ''
      const toolCalls: Array<OpenAI.Chat.Completions.ChatCompletionMessageToolCall> = []

      for (const block of content) {
        if (block.type === 'text') {
          textParts += block.text || ''
        } else if (block.type === 'tool_use') {
          toolCalls.push({
            id: block.id || randomUUID(),
            type: 'function',
            function: {
              name: block.name || '',
              arguments: typeof block.input === 'string' ? block.input : JSON.stringify(block.input || {}),
            },
          })
        }
        // Skip thinking blocks — OpenAI doesn't have them
      }

      const assistantMsg: any = {
        role: 'assistant',
        content: textParts || null,
      }
      if (toolCalls.length > 0) {
        assistantMsg.tool_calls = toolCalls
      }
      result.push(assistantMsg)
    }
  }

  return result
}

// Convert tools to OpenAI function format
function convertToolsToOpenAI(tools: Tools): Array<OpenAI.Chat.Completions.ChatCompletionTool> {
  return tools
    .filter(t => t.name !== 'ToolSearch') // Skip internal tools
    .map(tool => ({
      type: 'function' as const,
      function: {
        name: tool.name,
        description: typeof tool.description === 'string' ? tool.description : '',
        parameters: (tool as any).inputSchema || (tool as any).input_schema || { type: 'object', properties: {} },
      },
    }))
}

// Convert OpenAI response content to Anthropic content block format
function openAIResponseToContentBlocks(
  message: OpenAI.Chat.Completions.ChatCompletion.Choice['message'],
): any[] {
  const blocks: any[] = []

  if (message.content) {
    blocks.push({ type: 'text', text: message.content })
  }

  if (message.tool_calls) {
    for (const tc of message.tool_calls) {
      let parsedInput: any = {}
      try {
        parsedInput = JSON.parse(tc.function.arguments || '{}')
      } catch {
        parsedInput = {}
      }
      blocks.push({
        type: 'tool_use',
        id: tc.id,
        name: tc.function.name,
        input: parsedInput,
      })
    }
  }

  if (blocks.length === 0) {
    blocks.push({ type: 'text', text: '' })
  }

  return blocks
}

/**
 * Query an OpenAI-compatible model with streaming.
 *
 * Follows same generator interface as queryModel() in claude.ts:
 * yields StreamEvent and AssistantMessage objects.
 *
 * Ported from: srcodes/hermes-agent/run_agent.py _call_chat_completions()
 */
export async function* queryModelOpenAI(
  messages: Message[],
  systemPrompt: any,
  tools: Tools,
  signal: AbortSignal,
  options: Options,
  client: OpenAI,
  model: string,
): AsyncGenerator<StreamEvent | AssistantMessage | SystemAPIErrorMessage, void> {
  const openAIMessages = convertMessagesToOpenAI(messages, systemPrompt)
  const openAITools = convertToolsToOpenAI(tools)

  const requestParams: OpenAI.Chat.Completions.ChatCompletionCreateParamsStreaming = {
    model,
    messages: openAIMessages,
    stream: true,
    stream_options: { include_usage: true },
    ...(openAITools.length > 0 ? { tools: openAITools } : {}),
  }

  const start = Date.now()
  let stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>

  try {
    stream = await client.chat.completions.create(requestParams, { signal })
  } catch (err: any) {
    const errorMsg: SystemAPIErrorMessage = {
      type: 'system',
      level: 'error',
      content: `API error: ${err?.message || String(err)}`,
    }
    yield errorMsg
    return
  }

  // Accumulate response — same pattern as Hermes run_agent.py line 4268+
  let contentText = ''
  const toolCallsAcc: Map<number, { id: string; name: string; args: string }> = new Map()
  let responseModel = model
  let usageObj: any = null
  let isFirstDelta = true
  let ttftMs = 0

  for await (const chunk of stream) {
    if (signal.aborted) break

    // Track usage from final chunk
    if (chunk.usage) {
      usageObj = chunk.usage
    }
    if (chunk.model) {
      responseModel = chunk.model
    }

    if (!chunk.choices || chunk.choices.length === 0) continue

    const choice = chunk.choices[0]
    if (!choice.delta) continue

    if (isFirstDelta) {
      ttftMs = Date.now() - start
      isFirstDelta = false
    }

    // Accumulate text content
    if (choice.delta.content) {
      contentText += choice.delta.content
    }

    // Accumulate tool calls
    if (choice.delta.tool_calls) {
      for (const tc of choice.delta.tool_calls) {
        const idx = tc.index
        if (!toolCallsAcc.has(idx)) {
          toolCallsAcc.set(idx, {
            id: tc.id || randomUUID(),
            name: tc.function?.name || '',
            args: '',
          })
        }
        const acc = toolCallsAcc.get(idx)!
        if (tc.id) acc.id = tc.id
        if (tc.function?.name) acc.name = tc.function.name
        if (tc.function?.arguments) acc.args += tc.function.arguments
      }
    }

    // Yield stream events for progress display
    const streamEvent: StreamEvent = {
      type: 'stream_event',
      event: {
        type: 'content_block_delta',
        index: 0,
        delta: {
          type: 'text_delta',
          text: choice.delta.content || '',
        },
      },
      ...(isFirstDelta ? { ttftMs } : {}),
    }
    if (choice.delta.content) {
      yield streamEvent
    }
  }

  // Build content blocks in Anthropic format
  const contentBlocks: any[] = []
  if (contentText) {
    contentBlocks.push({ type: 'text', text: contentText })
  }
  for (const [, tc] of toolCallsAcc) {
    let parsedInput: any = {}
    try {
      parsedInput = JSON.parse(tc.args || '{}')
    } catch {
      parsedInput = {}
    }
    contentBlocks.push({
      type: 'tool_use',
      id: tc.id,
      name: tc.name,
      input: parsedInput,
    })
  }
  if (contentBlocks.length === 0) {
    contentBlocks.push({ type: 'text', text: '' })
  }

  // Build usage in Anthropic format
  const usage = {
    input_tokens: usageObj?.prompt_tokens || 0,
    output_tokens: usageObj?.completion_tokens || 0,
    cache_read_input_tokens: 0,
    cache_creation_input_tokens: 0,
  }

  // Determine stop reason
  const stopReason = toolCallsAcc.size > 0 ? 'tool_use' : 'end_turn'

  // Yield AssistantMessage — same shape as claude.ts content_block_stop handler
  const assistantMsg: AssistantMessage = {
    message: {
      id: `msg_${randomUUID()}`,
      type: 'message',
      role: 'assistant',
      content: contentBlocks,
      model: responseModel,
      stop_reason: stopReason,
      usage,
    },
    type: 'assistant',
    uuid: randomUUID(),
    timestamp: new Date().toISOString(),
  }

  yield assistantMsg
}

/**
 * Non-streaming query for OpenAI-compatible providers.
 * Used by queryModelWithoutStreaming when provider is not Anthropic.
 */
export async function queryModelOpenAINonStreaming(
  messages: Message[],
  systemPrompt: any,
  tools: Tools,
  signal: AbortSignal,
  options: Options,
  client: OpenAI,
  model: string,
): Promise<AssistantMessage> {
  const openAIMessages = convertMessagesToOpenAI(messages, systemPrompt)
  const openAITools = convertToolsToOpenAI(tools)

  const requestParams: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming = {
    model,
    messages: openAIMessages,
    ...(openAITools.length > 0 ? { tools: openAITools } : {}),
  }

  const response = await client.chat.completions.create(requestParams, { signal })
  const choice = response.choices[0]

  const contentBlocks = openAIResponseToContentBlocks(choice.message)
  const stopReason = choice.finish_reason === 'tool_calls' ? 'tool_use' : 'end_turn'

  return {
    message: {
      id: response.id || `msg_${randomUUID()}`,
      type: 'message',
      role: 'assistant',
      content: contentBlocks,
      model: response.model || model,
      stop_reason: stopReason,
      usage: {
        input_tokens: response.usage?.prompt_tokens || 0,
        output_tokens: response.usage?.completion_tokens || 0,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
      },
    },
    type: 'assistant',
    uuid: randomUUID(),
    timestamp: new Date().toISOString(),
  }
}
