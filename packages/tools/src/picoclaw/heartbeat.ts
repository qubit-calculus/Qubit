/**
 * Heartbeat service — ported from picoclaw/pkg/heartbeat/
 * Periodic task runner that reads HEARTBEAT.md and invokes a handler.
 */

import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// ── Types ────────────────────────────────────────────────────────────────────

export interface HeartbeatResult {
  status: 'ok' | 'error' | 'async'
  message?: string
}

export type HeartbeatHandler = (
  prompt: string,
  channel: string,
  chatId: string,
) => Promise<HeartbeatResult>

export interface HeartbeatConfig {
  workspace: string
  intervalMinutes?: number
  channel?: string
  chatId?: string
  handler: HeartbeatHandler
}

// ── Constants ────────────────────────────────────────────────────────────────

const MIN_INTERVAL_MINUTES = 5
const DEFAULT_INTERVAL_MINUTES = 30
const HEARTBEAT_FILE = 'HEARTBEAT.md'
export const USER_TASKS_MARKER =
  'Add your heartbeat tasks below this line:'

// ── Service ──────────────────────────────────────────────────────────────────

export class HeartbeatService {
  private timer?: ReturnType<typeof setInterval>
  private enabled = false
  private interval: number
  private workspace: string
  private channel: string
  private chatId: string
  private handler: HeartbeatHandler

  constructor(config: HeartbeatConfig) {
    this.workspace = config.workspace
    this.interval = Math.max(
      MIN_INTERVAL_MINUTES,
      config.intervalMinutes ?? DEFAULT_INTERVAL_MINUTES,
    ) * 60_000 // convert to ms
    this.channel = config.channel ?? 'system'
    this.chatId = config.chatId ?? 'heartbeat'
    this.handler = config.handler
  }

  /** Start the heartbeat loop */
  start(): void {
    if (this.enabled) return
    this.enabled = true

    // Initial execution after 1 second
    setTimeout(() => {
      if (this.enabled) void this.tick()
    }, 1000)

    this.timer = setInterval(() => {
      void this.tick()
    }, this.interval)
  }

  /** Stop the heartbeat loop */
  stop(): void {
    this.enabled = false
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = undefined
    }
  }

  /** Whether the service is running */
  get isRunning(): boolean {
    return this.enabled
  }

  private async tick(): Promise<void> {
    if (!this.enabled) return
    try {
      const prompt = await this.loadPrompt()
      if (!prompt) return
      await this.handler(prompt, this.channel, this.chatId)
    } catch {
      // Swallow — heartbeat errors should not crash the agent
    }
  }

  private async loadPrompt(): Promise<string | null> {
    try {
      const filePath = join(this.workspace, HEARTBEAT_FILE)
      return await readFile(filePath, 'utf-8')
    } catch {
      return null
    }
  }
}
