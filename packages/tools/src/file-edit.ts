import { z } from 'zod'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

const fileEditSchema = z.object({
  path: z.string().describe('Path to the file to edit'),
  oldString: z.string().describe('Exact string to replace (must be unique in the file)'),
  newString: z.string().describe('Replacement string'),
})

export class FileEditTool extends BaseTool<typeof fileEditSchema> {
  readonly name = 'edit'
  readonly description = `Edit a file by replacing an exact string match. The oldString must appear exactly once in the file.`
  readonly inputSchema = fileEditSchema
  readonly permission = 'default' as const

  async execute(input: z.infer<typeof fileEditSchema>, context: ToolExecutionContext): Promise<ToolResult> {
    const filePath = resolve(context.workspaceRoot, input.path)
    const content = await readFile(filePath, 'utf-8').catch(() => null)
    if (content === null) return this.err(`File not found: ${input.path}`)

    const count = content.split(input.oldString).length - 1
    if (count === 0) return this.err(`oldString not found in file.`)
    if (count > 1) return this.err(`oldString appears ${count} times — must be unique. Narrow it down.`)

    const updated = content.replace(input.oldString, input.newString)
    await writeFile(filePath, updated, 'utf-8')
    return this.ok(`Replaced 1 occurrence in ${input.path}`)
  }
}
