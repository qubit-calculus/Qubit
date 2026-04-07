import { z } from 'zod'
import { globby } from 'globby'
import { resolve } from 'node:path'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

const globSchema = z.object({
  pattern: z.string().describe('Glob pattern (e.g. **/*.ts, src/**/*.json)'),
  cwd: z.string().optional().describe('Base directory for the glob (workspace root by default)'),
  maxResults: z.number().optional().default(200),
})

export class GlobTool extends BaseTool<typeof globSchema> {
  readonly name = 'glob'
  readonly description = `Find files matching a glob pattern. Returns a list of matching absolute paths.`
  readonly inputSchema = globSchema
  readonly permission = 'default' as const
  readonly readonly = true

  async execute(input: z.infer<typeof globSchema>, context: ToolExecutionContext): Promise<ToolResult> {
    const cwd = resolve(context.workspaceRoot, input.cwd ?? '.')
    const matches = await globby(input.pattern, {
      cwd,
      absolute: true,
      ignore: ['**/node_modules/**', '**/.git/**', '**/dist/**'],
      onlyFiles: true,
    })
    const limited = matches.slice(0, input.maxResults)
    if (limited.length === 0) return this.ok('No files matched.')
    return this.ok(limited.join('\n'))
  }
}
