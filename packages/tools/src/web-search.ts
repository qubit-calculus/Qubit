/**
 * Web Search Tool — Structured web search with multiple engine support.
 *
 * Ported from openclaw/src/web-search/ and hermes-agent/tools/web_search_tool.py.
 * Supports Brave, SearXNG, Tavily, and Serper engines.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

// ── Types ──────────────────────────────────────────────────────────────────

export interface SearchResult {
  title: string
  url: string
  snippet: string
  position: number
}

export interface SearchEngineConfig {
  engine: 'brave' | 'searxng' | 'tavily' | 'serper' | 'duckduckgo'
  apiKey?: string
  baseUrl?: string
}

// ── Engine Implementations ─────────────────────────────────────────────────

async function searchBrave(query: string, count: number, apiKey: string): Promise<SearchResult[]> {
  const url = new URL('https://api.search.brave.com/res/v1/web/search')
  url.searchParams.set('q', query)
  url.searchParams.set('count', String(count))

  const res = await fetch(url.toString(), {
    headers: { 'X-Subscription-Token': apiKey, Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`Brave search failed: ${res.status} ${res.statusText}`)
  const data = await res.json() as any
  return (data.web?.results ?? []).map((r: any, i: number) => ({
    title: r.title ?? '',
    url: r.url ?? '',
    snippet: r.description ?? '',
    position: i + 1,
  }))
}

async function searchSearxng(query: string, count: number, baseUrl: string): Promise<SearchResult[]> {
  const url = new URL('/search', baseUrl)
  url.searchParams.set('q', query)
  url.searchParams.set('format', 'json')
  url.searchParams.set('pageno', '1')

  const res = await fetch(url.toString())
  if (!res.ok) throw new Error(`SearXNG search failed: ${res.status}`)
  const data = await res.json() as any
  return (data.results ?? []).slice(0, count).map((r: any, i: number) => ({
    title: r.title ?? '',
    url: r.url ?? '',
    snippet: r.content ?? '',
    position: i + 1,
  }))
}

async function searchTavily(query: string, count: number, apiKey: string): Promise<SearchResult[]> {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      max_results: count,
      search_depth: 'basic',
    }),
  })
  if (!res.ok) throw new Error(`Tavily search failed: ${res.status}`)
  const data = await res.json() as any
  return (data.results ?? []).map((r: any, i: number) => ({
    title: r.title ?? '',
    url: r.url ?? '',
    snippet: r.content ?? '',
    position: i + 1,
  }))
}

async function searchSerper(query: string, count: number, apiKey: string): Promise<SearchResult[]> {
  const res = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: { 'X-API-KEY': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: query, num: count }),
  })
  if (!res.ok) throw new Error(`Serper search failed: ${res.status}`)
  const data = await res.json() as any
  return (data.organic ?? []).map((r: any, i: number) => ({
    title: r.title ?? '',
    url: r.link ?? '',
    snippet: r.snippet ?? '',
    position: i + 1,
  }))
}

// ── Engine Resolver ────────────────────────────────────────────────────────

function resolveEngine(): SearchEngineConfig {
  // Try engines in priority order
  if (process.env.BRAVE_API_KEY) {
    return { engine: 'brave', apiKey: process.env.BRAVE_API_KEY }
  }
  if (process.env.TAVILY_API_KEY) {
    return { engine: 'tavily', apiKey: process.env.TAVILY_API_KEY }
  }
  if (process.env.SERPER_API_KEY) {
    return { engine: 'serper', apiKey: process.env.SERPER_API_KEY }
  }
  if (process.env.SEARXNG_URL) {
    return { engine: 'searxng', baseUrl: process.env.SEARXNG_URL }
  }
  // Fallback: no engine configured
  return { engine: 'duckduckgo' }
}

async function doSearch(query: string, count: number, config?: SearchEngineConfig): Promise<SearchResult[]> {
  const engine = config ?? resolveEngine()

  switch (engine.engine) {
    case 'brave':
      if (!engine.apiKey) throw new Error('BRAVE_API_KEY required')
      return searchBrave(query, count, engine.apiKey)
    case 'tavily':
      if (!engine.apiKey) throw new Error('TAVILY_API_KEY required')
      return searchTavily(query, count, engine.apiKey)
    case 'serper':
      if (!engine.apiKey) throw new Error('SERPER_API_KEY required')
      return searchSerper(query, count, engine.apiKey)
    case 'searxng':
      return searchSearxng(query, count, engine.baseUrl ?? 'http://localhost:8888')
    default:
      throw new Error(
        'No search engine configured. Set one of: BRAVE_API_KEY, TAVILY_API_KEY, SERPER_API_KEY, or SEARXNG_URL'
      )
  }
}

// ── Web Search Tool ────────────────────────────────────────────────────────

const webSearchSchema = z.object({
  query: z.string().describe('The search query'),
  count: z.number().optional().default(5).describe('Number of results to return (1-20)'),
  engine: z.enum(['brave', 'searxng', 'tavily', 'serper', 'auto']).optional().default('auto')
    .describe('Search engine to use. "auto" picks from available API keys.'),
})

export class WebSearchTool extends BaseTool<typeof webSearchSchema> {
  readonly name = 'web_search'
  readonly description = `Search the web using Brave, SearXNG, Tavily, or Serper.
Returns structured results with title, URL, and snippet.

Requires one of these environment variables:
- BRAVE_API_KEY — Brave Search API
- TAVILY_API_KEY — Tavily AI Search
- SERPER_API_KEY — Serper (Google) Search
- SEARXNG_URL — Self-hosted SearXNG instance`
  readonly inputSchema = webSearchSchema
  readonly permission = 'default' as const
  readonly readonly = true

  /** Override for testing */
  engineConfig?: SearchEngineConfig

  async execute(
    input: z.infer<typeof webSearchSchema>,
    _context: ToolExecutionContext,
  ): Promise<ToolResult> {
    const count = Math.min(Math.max(input.count ?? 5, 1), 20)
    const config = input.engine && input.engine !== 'auto'
      ? this.resolveExplicitEngine(input.engine)
      : this.engineConfig

    try {
      const results = await doSearch(input.query, count, config)
      if (results.length === 0) {
        return this.ok(`No results found for "${input.query}"`)
      }
      const lines = results.map((r) =>
        `${r.position}. **${r.title}**\n   ${r.url}\n   ${r.snippet}`
      )
      return this.ok(lines.join('\n\n'))
    } catch (err) {
      return this.err(`Search failed: ${String(err)}`)
    }
  }

  private resolveExplicitEngine(engine: 'brave' | 'searxng' | 'tavily' | 'serper'): SearchEngineConfig {
    switch (engine) {
      case 'brave': return { engine, apiKey: process.env.BRAVE_API_KEY }
      case 'tavily': return { engine, apiKey: process.env.TAVILY_API_KEY }
      case 'serper': return { engine, apiKey: process.env.SERPER_API_KEY }
      case 'searxng': return { engine, baseUrl: process.env.SEARXNG_URL }
    }
  }
}
