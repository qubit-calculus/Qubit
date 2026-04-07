import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

const webFetchSchema = z.object({
  url: z.string().url().describe('URL to fetch'),
  maxLength: z.number().optional().default(50_000).describe('Max characters to return'),
})

export class WebFetchTool extends BaseTool<typeof webFetchSchema> {
  readonly name = 'web_fetch'
  readonly description = `Fetch the content of a web page and convert HTML to readable text.`
  readonly inputSchema = webFetchSchema
  readonly permission = 'default' as const
  readonly readonly = true

  async execute(input: z.infer<typeof webFetchSchema>, context: ToolExecutionContext): Promise<ToolResult> {
    this.reportProgress(`Fetching ${input.url}`)
    try {
      const resp = await fetch(input.url, {
        headers: { 'User-Agent': 'Qubit/0.1 (personal AI agent)' },
        signal: context.signal,
      })
      if (!resp.ok) return this.err(`HTTP ${resp.status} for ${input.url}`)
      const text = await resp.text()
      // Strip HTML tags for readability
      const plain = text
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim()
      return this.ok(plain.slice(0, input.maxLength))
    } catch (err) {
      return this.err(`Fetch failed: ${String(err)}`)
    }
  }
}

// ── Web Search (DuckDuckGo / Tavily) ─────────────────────────────────────────
const webSearchSchema = z.object({
  query: z.string().describe('Search query'),
  maxResults: z.number().optional().default(5),
  provider: z.enum(['duckduckgo', 'tavily', 'brave']).optional().default('duckduckgo'),
})

export class WebSearchTool extends BaseTool<typeof webSearchSchema> {
  readonly name = 'web_search'
  readonly description = `Search the web and return a list of results (title, URL, snippet).`
  readonly inputSchema = webSearchSchema
  readonly permission = 'default' as const
  readonly readonly = true

  constructor(private readonly apiKeys: Record<string, string> = {}) { super() }

  async execute(input: z.infer<typeof webSearchSchema>, context: ToolExecutionContext): Promise<ToolResult> {
    this.reportProgress(`Searching: ${input.query}`)

    if (input.provider === 'tavily' && this.apiKeys['tavily']) {
      return this.tavilySearch(input.query, input.maxResults, this.apiKeys['tavily'])
    }

    // DuckDuckGo instant answer (no key required)
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(input.query)}&format=json&no_html=1`
    try {
      const resp = await fetch(url, { signal: context.signal })
      const data = await resp.json() as Record<string, unknown>
      const results: string[] = []
      if (data['AbstractText']) results.push(`Summary: ${data['AbstractText']}`)
      const related = (data['RelatedTopics'] as Array<Record<string, string>> | undefined) ?? []
      for (const r of related.slice(0, input.maxResults)) {
        if (r['Text']) results.push(`• ${r['Text']}\n  ${r['FirstURL'] ?? ''}`)
      }
      return this.ok(results.join('\n\n') || 'No results found.')
    } catch (err) {
      return this.err(`Search failed: ${String(err)}`)
    }
  }

  private async tavilySearch(query: string, max: number, apiKey: string): Promise<ToolResult> {
    const resp = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: apiKey, query, max_results: max }),
    })
    const data = await resp.json() as Record<string, unknown>
    const results = (data['results'] as Array<Record<string, string>> | undefined) ?? []
    const text = results.map((r) => `**${r['title']}**\n${r['url']}\n${r['content']}`).join('\n\n')
    return this.ok(text || 'No results found.')
  }
}
