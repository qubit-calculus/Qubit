/**
 * TTS Tool — Text-to-speech synthesis.
 *
 * Transcribed from srcodes/hermes-agent/tools/tts_tool.py.
 * Supports multiple providers: Edge TTS (free), ElevenLabs, OpenAI, MiniMax.
 * The tool accepts text and returns a path to the generated audio file.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

// ── Constants (from tts_tool.py) ───────────────────────────────────────────

const MAX_TEXT_LENGTH = 4_000

export type TtsProvider = 'edge' | 'elevenlabs' | 'openai' | 'minimax'

const PROVIDER_DEFAULTS: Record<TtsProvider, { voice: string; model?: string }> = {
  edge: { voice: 'en-US-AriaNeural' },
  elevenlabs: { voice: 'pNInz6obpgDQGcFmaJgB', model: 'eleven_multilingual_v2' },
  openai: { voice: 'alloy', model: 'gpt-4o-mini-tts' },
  minimax: { voice: 'English_Graceful_Lady', model: 'speech-2.8-hd' },
}

// ── Schema ─────────────────────────────────────────────────────────────────

const ttsSchema = z.object({
  text: z.string().max(MAX_TEXT_LENGTH).describe('Text to convert to speech'),
  provider: z.enum(['edge', 'elevenlabs', 'openai', 'minimax']).optional()
    .describe('TTS provider (default: edge)'),
  voice: z.string().optional().describe('Voice ID or name override'),
  format: z.enum(['mp3', 'opus']).optional().default('mp3')
    .describe('Output format: mp3 or opus (for Telegram voice)'),
})

// ── TTS Tool ───────────────────────────────────────────────────────────────

export class TtsTool extends BaseTool<typeof ttsSchema> {
  readonly name = 'text_to_speech'
  readonly description = `Convert text to speech audio.
Supports multiple providers:
- edge: Free Microsoft Edge neural voices (default, no API key needed)
- elevenlabs: High-quality premium voices (needs ELEVENLABS_API_KEY)
- openai: OpenAI TTS (needs OPENAI_API_KEY)
- minimax: Voice cloning support (needs MINIMAX_API_KEY)

Returns the path to the generated audio file.`
  readonly inputSchema = ttsSchema
  readonly permission = 'default' as const

  /**
   * Hook for actual TTS generation — wired by CLI/gateway.
   * Override to provide the speech synthesis backend.
   */
  onSynthesize?: (opts: {
    text: string
    provider: TtsProvider
    voice: string
    model?: string
    format: string
    signal?: AbortSignal
  }) => Promise<{ filePath: string; durationMs?: number }>

  async execute(
    input: z.infer<typeof ttsSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    if (!input.text.trim()) {
      return this.err('Text cannot be empty')
    }

    if (!this.onSynthesize) {
      return this.err('TTS backend not configured. Wire onSynthesize in CLI/gateway.')
    }

    const provider = (input.provider ?? 'edge') as TtsProvider
    const defaults = PROVIDER_DEFAULTS[provider]
    const voice = input.voice ?? defaults.voice
    const format = input.format ?? 'mp3'

    this.reportProgress(`Generating speech (${provider}, ${voice})`)

    try {
      const result = await this.onSynthesize({
        text: input.text,
        provider,
        voice,
        model: defaults.model,
        format,
        signal: context.signal,
      })

      const durationInfo = result.durationMs
        ? ` (${(result.durationMs / 1000).toFixed(1)}s audio)`
        : ''
      return this.ok(`Audio saved: ${result.filePath}${durationInfo}`)
    } catch (err) {
      return this.err(`TTS generation failed: ${String(err)}`)
    }
  }
}
