/**
 * Transcription Tool — Audio-to-text transcription (stub).
 *
 * Transcribed from srcodes/hermes-agent/tools/transcription_tools.py.
 * Supports local (faster-whisper), Groq, and OpenAI Whisper providers.
 *
 * TODO: Implement full provider dispatch and audio format conversion.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

// ── Constants (from transcription_tools.py) ────────────────────────────────

const SUPPORTED_FORMATS = new Set([
  '.mp3', '.mp4', '.mpeg', '.mpga', '.m4a', '.wav', '.webm', '.ogg', '.aac',
])
const MAX_FILE_SIZE = 25 * 1024 * 1024 // 25 MB

export type TranscriptionProvider = 'local' | 'groq' | 'openai'

// ── Schema ─────────────────────────────────────────────────────────────────

const transcriptionSchema = z.object({
  audio_path: z.string().describe('Path to the audio file to transcribe'),
  provider: z.enum(['local', 'groq', 'openai']).optional()
    .describe('Transcription provider (default: local)'),
  language: z.string().optional().default('en')
    .describe('Language code for transcription (e.g., "en", "es")'),
})

// ── Transcription Tool ─────────────────────────────────────────────────────

export class TranscriptionTool extends BaseTool<typeof transcriptionSchema> {
  readonly name = 'transcribe_audio'
  readonly description = `Transcribe audio files to text using speech-to-text AI.
Providers:
- local: faster-whisper running locally (free, no API key)
- groq: Groq Whisper API (needs GROQ_API_KEY)
- openai: OpenAI Whisper API (needs VOICE_TOOLS_OPENAI_KEY)

Supported formats: mp3, mp4, mpeg, mpga, m4a, wav, webm, ogg, aac
Max file size: 25 MB`
  readonly inputSchema = transcriptionSchema
  readonly permission = 'default' as const
  readonly readonly = true

  /** Hook for audio transcription — wired by CLI/gateway. */
  onTranscribe?: (opts: {
    audioPath: string
    provider: TranscriptionProvider
    language: string
    signal?: AbortSignal
  }) => Promise<{ transcript: string; durationMs?: number }>

  async execute(
    input: z.infer<typeof transcriptionSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    if (!input.audio_path.trim()) return this.err('audio_path is required')

    // Validate file extension
    const ext = '.' + input.audio_path.split('.').pop()?.toLowerCase()
    if (!SUPPORTED_FORMATS.has(ext)) {
      return this.err(`Unsupported format: ${ext}. Supported: ${[...SUPPORTED_FORMATS].join(', ')}`)
    }

    if (!this.onTranscribe) {
      return this.err('Transcription backend not configured. Wire onTranscribe in CLI/gateway.')
    }

    const provider = (input.provider ?? 'local') as TranscriptionProvider
    this.reportProgress(`Transcribing audio (${provider})`)

    try {
      const result = await this.onTranscribe({
        audioPath: input.audio_path,
        provider,
        language: input.language ?? 'en',
        signal: context.signal,
      })

      if (!result.transcript.trim()) {
        return this.ok('(no speech detected)')
      }
      return this.ok(result.transcript)
    } catch (err) {
      return this.err(`Transcription failed: ${String(err)}`)
    }
  }
}
