import { z } from 'zod'
import { writeFile, mkdir } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

const fileWriteSchema = z.object({
  path: z.string().describe('Absolute or workspace-relative path to write'),
  content: z.string().describe('Full file content to write'),
})

export class FileWriteTool extends BaseTool<typeof fileWriteSchema> {
  readonly name = 'write'
  readonly description = `Write content to a file. Creates the file and any parent directories if they don't exist. Overwrites existing content completely.`
  readonly inputSchema = fileWriteSchema
  readonly permission = 'default' as const

  async execute(input: z.infer<typeof fileWriteSchema>, context: ToolExecutionContext): Promise<ToolResult> {
    const filePath = resolve(context.workspaceRoot, input.path)
    await mkdir(dirname(filePath), { recursive: true })
    await writeFile(filePath, input.content, 'utf-8')
    return this.ok(`Written ${input.content.length} chars to ${input.path}`)
  }
}
