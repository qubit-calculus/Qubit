/**
 * Image Generation Tool — Multi-backend image generation (stub).
 *
 * Transcribed from srcodes/hermes-agent/tools/image_generation_tool.py.
 * Generates images via FAL.ai FLUX 2 Pro with optional Clarity upscaling.
 *
 * TODO: Implement full provider dispatch and upscaling pipeline.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

// ── Constants (from image_generation_tool.py) ──────────────────────────────

const VALID_ASPECT_RATIOS = ['landscape', 'square', 'portrait'] as const
const ASPECT_RATIO_MAP: Record<string, string> = {
  landscape: 'landscape_16_9',
  square: 'square_hd',
  portrait: 'portrait_16_9',
}

// ── Schema ─────────────────────────────────────────────────────────────────

const imageGenSchema = z.object({
  prompt: z.string().describe('Text description of the image to generate'),
  aspect_ratio: z.enum(VALID_ASPECT_RATIOS).optional().default('landscape')
    .describe('Aspect ratio: landscape, square, or portrait'),
  num_images: z.number().min(1).max(4).optional().default(1)
    .describe('Number of images to generate (1-4)'),
  upscale: z.boolean().optional().default(true)
    .describe('Automatically upscale the generated image'),
})

// ── Image Generation Tool ──────────────────────────────────────────────────

export class ImageGenerationTool extends BaseTool<typeof imageGenSchema> {
  readonly name = 'image_generate'
  readonly description = `Generate images from text prompts using AI image models.
Supports configurable aspect ratios and optional 2x upscaling.
Returns URLs or file paths to the generated images.`
  readonly inputSchema = imageGenSchema
  readonly permission = 'default' as const

  /** Hook for image generation — wired by CLI/gateway. */
  onGenerate?: (opts: {
    prompt: string
    aspectRatio: string
    numImages: number
    upscale: boolean
    signal?: AbortSignal
  }) => Promise<Array<{ url: string; filePath?: string }>>

  async execute(
    input: z.infer<typeof imageGenSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    if (!input.prompt.trim()) return this.err('Prompt cannot be empty')

    if (!this.onGenerate) {
      return this.err('Image generation backend not configured. Wire onGenerate in CLI/gateway.')
    }

    const aspectRatio = ASPECT_RATIO_MAP[input.aspect_ratio ?? 'landscape'] ?? 'landscape_16_9'
    this.reportProgress(`Generating ${input.num_images} image(s): "${input.prompt.slice(0, 50)}"`)

    try {
      const images = await this.onGenerate({
        prompt: input.prompt,
        aspectRatio,
        numImages: input.num_images ?? 1,
        upscale: input.upscale ?? true,
        signal: context.signal,
      })

      const lines = images.map((img, i) =>
        `Image ${i + 1}: ${img.filePath ?? img.url}`,
      )
      return this.ok(lines.join('\n'))
    } catch (err) {
      return this.err(`Image generation failed: ${String(err)}`)
    }
  }
}
