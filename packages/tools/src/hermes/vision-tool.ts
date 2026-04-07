/**
 * Vision Tool — Image analysis using multimodal LLMs.
 *
 * Transcribed from srcodes/hermes-agent/tools/vision_tools.py.
 * Downloads images from URLs, converts to base64, and sends to a vision
 * model for analysis. Includes SSRF protection via URL safety checks.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

// ── Constants ──────────────────────────────────────────────────────────────

const DOWNLOAD_TIMEOUT_MS = 30_000
const MAX_IMAGE_SIZE = 20 * 1024 * 1024 // 20 MB
const MAX_RETRIES = 3

/** MIME type detection from magic bytes (from vision_tools.py). */
const MAGIC_BYTES: Array<[Uint8Array | string, string]> = [
  [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'image/png'],
  [new Uint8Array([0xff, 0xd8, 0xff]), 'image/jpeg'],
  ['GIF87a', 'image/gif'],
  ['GIF89a', 'image/gif'],
  ['BM', 'image/bmp'],
]

const EXT_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.gif': 'image/gif', '.bmp': 'image/bmp', '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
}

// ── Schema ─────────────────────────────────────────────────────────────────

const visionSchema = z.object({
  image_url: z.string().describe('Image URL (http/https) or local file path to analyze'),
  question: z.string().describe('Question or analysis request about the image'),
  model: z.string().optional().describe('Vision model override'),
})

// ── Helpers ────────────────────────────────────────────────────────────────

function detectMimeFromBytes(header: Uint8Array): string | null {
  for (const [pattern, mime] of MAGIC_BYTES) {
    const bytes = typeof pattern === 'string'
      ? new TextEncoder().encode(pattern)
      : pattern
    if (header.length >= bytes.length &&
        bytes.every((b, i) => header[i] === b)) {
      return mime
    }
  }
  // WEBP: RIFF....WEBP
  if (header.length >= 12 &&
      header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46 &&
      header[8] === 0x57 && header[9] === 0x45 && header[10] === 0x42 && header[11] === 0x50) {
    return 'image/webp'
  }
  return null
}

function mimeFromExtension(url: string): string {
  const ext = url.split('?')[0].split('#')[0].split('.').pop()?.toLowerCase()
  return ext ? (EXT_MIME[`.${ext}`] ?? 'image/jpeg') : 'image/jpeg'
}

// ── Vision Tool ────────────────────────────────────────────────────────────

export class VisionTool extends BaseTool<typeof visionSchema> {
  readonly name = 'vision_analyze'
  readonly description = `Analyze images using AI vision. Provide an image URL and a question.
The tool downloads the image, detects its format, and sends it to a
multimodal vision model for comprehensive analysis.

Supports JPEG, PNG, GIF, BMP, WebP formats.
URLs are validated against private/internal addresses (SSRF protection).`
  readonly inputSchema = visionSchema
  readonly permission = 'default' as const
  readonly readonly = true

  /**
   * Hook for vision LLM call — wired by gateway/CLI.
   * Override to route to the configured vision provider.
   */
  onVisionAnalyze?: (opts: {
    imageBase64: string
    mimeType: string
    prompt: string
    model?: string
    signal?: AbortSignal
  }) => Promise<string>

  /**
   * Hook for URL safety check — wired by gateway/CLI.
   * Returns true if URL is safe to fetch (not private/internal).
   */
  isUrlSafe?: (url: string) => boolean

  async execute(
    input: z.infer<typeof visionSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    const { image_url, question, model } = input

    if (!image_url) return this.err('image_url is required')
    if (!question) return this.err('question is required')

    // Validate URL safety (SSRF protection)
    if (image_url.startsWith('http') && this.isUrlSafe && !this.isUrlSafe(image_url)) {
      return this.err('Blocked: URL points to a private/internal address')
    }

    this.reportProgress(`Analyzing image: ${image_url.slice(0, 60)}`)

    try {
      // Download or read image
      let imageData: Uint8Array
      if (image_url.startsWith('http://') || image_url.startsWith('https://')) {
        const resp = await fetch(image_url, {
          headers: { 'User-Agent': 'Qubit/0.1 (vision)' },
          signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
        })
        if (!resp.ok) return this.err(`HTTP ${resp.status} downloading image`)
        imageData = new Uint8Array(await resp.arrayBuffer())
      } else {
        // Local file path
        const { readFile } = await import('node:fs/promises')
        imageData = new Uint8Array(await readFile(image_url))
      }

      if (imageData.length > MAX_IMAGE_SIZE) {
        return this.err(`Image too large: ${(imageData.length / 1024 / 1024).toFixed(1)} MB (max 20 MB)`)
      }

      // Detect MIME type from magic bytes, fall back to extension
      const mimeType = detectMimeFromBytes(imageData.slice(0, 64)) ?? mimeFromExtension(image_url)
      if (!mimeType.startsWith('image/')) {
        return this.err('File does not appear to be a valid image')
      }

      // Convert to base64
      const base64 = Buffer.from(imageData).toString('base64')

      if (!this.onVisionAnalyze) {
        return this.err('Vision backend not configured. Wire onVisionAnalyze in CLI/gateway.')
      }

      const prompt = `Fully describe and explain everything about this image, then answer the following question:\n\n${question}`
      const analysis = await this.onVisionAnalyze({
        imageBase64: base64,
        mimeType,
        prompt,
        model,
        signal: context.signal,
      })

      return this.ok(analysis || 'Image could not be analyzed.')
    } catch (err) {
      return this.err(`Vision analysis failed: ${String(err)}`)
    }
  }
}
