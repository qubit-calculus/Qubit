import { z } from 'zod'
import { readFile } from 'node:fs/promises'
import { stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB

const fileReadSchema = z.object({
  path: z.string().describe('Absolute or workspace-relative path to the file'),
  startLine: z.number().optional().describe('Start reading from this line (1-indexed)'),
  endLine: z.number().optional().describe('Stop reading at this line (1-indexed, inclusive)'),
})

export class FileReadTool extends BaseTool<typeof fileReadSchema> {
  readonly name = 'read'
  readonly description = `Read the contents of a file.
  - Supports text files and will detect binary / image files.
  - Use startLine/endLine to read a portion of large files.
  - Returns file content as text.`
  readonly inputSchema = fileReadSchema
  readonly permission = 'default' as const
  readonly readonly = true

  async execute(input: z.infer<typeof fileReadSchema>, context: ToolExecutionContext): Promise<ToolResult> {
    const filePath = resolve(context.workspaceRoot, input.path)
    this.reportProgress(`Reading ${input.path}`)

    try {
      const stats = await stat(filePath)
      if (stats.size > MAX_FILE_SIZE) {
        return this.err(`File is too large (${Math.round(stats.size / 1024)}KB). Max 5MB.`)
      }

      const raw = await readFile(filePath)

      // Detect binary (null bytes in first 8KB)
      const sample = raw.slice(0, 8192)
      if (sample.includes(0)) {
        return {
          content: [{ type: 'image', data: raw.toString('base64'), mediaType: 'application/octet-stream' }],
        }
      }

      let text = raw.toString('utf-8')
      const lines = text.split('\n')

      if (input.startLine !== undefined || input.endLine !== undefined) {
        const start = (input.startLine ?? 1) - 1
        const end = input.endLine !== undefined ? input.endLine : lines.length
        const selected = lines.slice(start, end)
        text = selected
          .map((l, i) => `${start + i + 1}: ${l}`)
          .join('\n')
      }

      return this.ok(text)
    } catch (err) {
      return this.err(`Failed to read file: ${String(err)}`)
    }
  }
}
