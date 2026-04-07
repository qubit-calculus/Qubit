import { z } from 'zod'
import { resolve } from 'node:path'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import { getWorkerPool } from './worker-pool.js'

const grepSchema = z.object({
  pattern: z.string().describe('Search pattern (regex or literal)'),
  path: z.string().optional().default('.').describe('File or directory to search'),
  filePattern: z.string().optional().describe('Filter files by glob (e.g. *.ts)'),
  caseInsensitive: z.boolean().optional().default(false),
  contextLines: z.number().optional().default(0).describe('Lines of context around each match'),
  maxResults: z.number().optional().default(100),
})

export class GrepTool extends BaseTool<typeof grepSchema> {
  readonly name = 'grep'
  readonly description = `Search file contents using ripgrep. Fast, regex-capable content search.`
  readonly inputSchema = grepSchema
  readonly permission = 'default' as const
  readonly readonly = true

  async execute(input: z.infer<typeof grepSchema>, context: ToolExecutionContext): Promise<ToolResult> {
    const searchPath = resolve(context.workspaceRoot, input.path)
    const pool = getWorkerPool()

    // Build rg command
    const args: string[] = ['rg', '--no-heading', '--with-filename', '--line-number', `--max-count=${input.maxResults}`]
    if (input.caseInsensitive) args.push('-i')
    if (input.contextLines > 0) args.push(`-C${input.contextLines}`)
    if (input.filePattern) args.push(`--glob=${input.filePattern}`)
    args.push('--', JSON.stringify(input.pattern), JSON.stringify(searchPath))

    try {
      const result = await pool.exec(args.join(' '), { cwd: context.workspaceRoot })
      const out = result.stdout.trim()
      if (!out) return this.ok('No matches found.')
      return this.ok(out)
    } catch {
      // Fall back to grep if rg is not available
      const fallbackArgs = ['grep', '-r', '-n']
      if (input.caseInsensitive) fallbackArgs.push('-i')
      fallbackArgs.push(JSON.stringify(input.pattern), JSON.stringify(searchPath))
      try {
        const result = await pool.exec(fallbackArgs.join(' '), { cwd: context.workspaceRoot })
        return this.ok(result.stdout.trim() || 'No matches found.')
      } catch {
        return this.ok('No matches found.')
      }
    }
  }
}
