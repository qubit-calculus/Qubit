/**
 * Browser Tool — Playwright/Camofox browser automation.
 *
 * Transcribed from srcodes/hermes-agent/tools/browser_tool.py.
 * Supports local headless Chromium and cloud providers (Browserbase).
 * Uses accessibility tree snapshots for LLM-friendly page representation.
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'

// ── Types ──────────────────────────────────────────────────────────────────

export interface BrowserSession {
  id: string
  taskId: string
  url: string
  title: string
  createdAt: number
  lastAccessedAt: number
}

// ── Constants ──────────────────────────────────────────────────────────────

const DEFAULT_COMMAND_TIMEOUT = 30_000
const SNAPSHOT_SUMMARIZE_THRESHOLD = 8_000

// ── Schema ─────────────────────────────────────────────────────────────────

const browserSchema = z.object({
  action: z.enum([
    'navigate', 'snapshot', 'click', 'type', 'scroll',
    'back', 'forward', 'close', 'screenshot',
  ]).describe('Browser action to perform'),
  url: z.string().optional().describe('URL to navigate to (for navigate action)'),
  selector: z.string().optional().describe('Element selector (@ref or CSS) for click/type'),
  text: z.string().optional().describe('Text to type (for type action)'),
  direction: z.enum(['up', 'down']).optional().default('down').describe('Scroll direction'),
  taskId: z.string().optional().describe('Task/session isolation ID'),
})

// ── Session Registry ───────────────────────────────────────────────────────

const _sessions = new Map<string, BrowserSession>()

// ── Browser Tool ───────────────────────────────────────────────────────────

export class BrowserTool extends BaseTool<typeof browserSchema> {
  readonly name = 'browser'
  readonly description = `Automate a web browser for navigation, interaction, and content extraction.
Uses accessibility tree snapshots for text-based page representation.

Actions:
- navigate: Go to a URL
- snapshot: Get current page content as accessible text
- click: Click an element by @ref selector or CSS
- type: Type text into an input field
- scroll: Scroll the page up or down
- back/forward: Navigate browser history
- screenshot: Capture a screenshot (returns base64)
- close: Close the browser session`
  readonly inputSchema = browserSchema
  readonly permission = 'default' as const

  /**
   * Hook for actual browser operations — wired by CLI/gateway at startup.
   * Default returns placeholder. Override with Playwright or Camofox backend.
   */
  onBrowserAction?: (opts: {
    action: string
    url?: string
    selector?: string
    text?: string
    direction?: string
    taskId: string
    signal?: AbortSignal
  }) => Promise<{ content: string; title?: string; url?: string }>

  async execute(
    input: z.infer<typeof browserSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    const taskId = input.taskId ?? 'default'

    if (input.action === 'navigate' && !input.url) {
      return this.err('navigate requires a url')
    }
    if ((input.action === 'click' || input.action === 'type') && !input.selector) {
      return this.err(`${input.action} requires a selector`)
    }
    if (input.action === 'type' && !input.text) {
      return this.err('type requires text')
    }

    if (!this.onBrowserAction) {
      return this.err(
        'Browser backend not configured. Wire onBrowserAction with Playwright or Camofox.',
      )
    }

    this.reportProgress(
      input.action === 'navigate'
        ? `Navigating to ${input.url}`
        : `Browser: ${input.action}`,
    )

    try {
      const result = await this.onBrowserAction({
        action: input.action,
        url: input.url,
        selector: input.selector,
        text: input.text,
        direction: input.direction,
        taskId,
        signal: context.signal,
      })

      // Update session tracking
      if (result.url) {
        _sessions.set(taskId, {
          id: taskId,
          taskId,
          url: result.url,
          title: result.title ?? '',
          createdAt: _sessions.get(taskId)?.createdAt ?? Date.now(),
          lastAccessedAt: Date.now(),
        })
      }

      // Truncate long snapshots
      let content = result.content
      if (content.length > SNAPSHOT_SUMMARIZE_THRESHOLD) {
        content = content.slice(0, SNAPSHOT_SUMMARIZE_THRESHOLD) +
          `\n\n... [truncated — ${content.length} total chars]`
      }

      const header = result.title
        ? `[${result.title}] ${result.url ?? ''}\n\n`
        : ''
      return this.ok(header + content)
    } catch (err) {
      return this.err(`Browser action failed: ${String(err)}`)
    }
  }
}
