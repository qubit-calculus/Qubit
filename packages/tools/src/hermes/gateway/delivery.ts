/**
 * Gateway delivery routing — TypeScript port of
 * srcodes/hermes-agent/gateway/delivery.py
 *
 * Routes cron job outputs and agent responses to the right destination:
 * - Explicit targets ("telegram:123456")
 * - Platform home channels ("telegram" → home channel)
 * - Origin (back to where the message came from)
 * - Local (saved to files)
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  Platform,
  type BasePlatformAdapter,
  type HomeChannel,
  type SessionSource,
} from './platform-adapter'

// ── Constants ────────────────────────────────────────────────────────────────

export const MAX_PLATFORM_OUTPUT = 4000
export const TRUNCATED_VISIBLE = 3800

// ── Delivery Target ──────────────────────────────────────────────────────────

export interface DeliveryTarget {
  platform: Platform
  chatId?: string
  threadId?: string
  isOrigin: boolean
  isExplicit: boolean
}

/**
 * Parse a delivery target string.
 *
 * Formats:
 * - "origin" → back to source
 * - "local"  → local files only
 * - "telegram" → platform home channel
 * - "telegram:123456" → specific chat
 * - "telegram:123456:789" → specific chat + thread
 */
export function parseDeliveryTarget(target: string, origin?: SessionSource): DeliveryTarget {
  const t = target.trim().toLowerCase()

  if (t === 'origin') {
    if (origin) {
      return {
        platform: origin.platform,
        chatId: origin.chatId,
        threadId: origin.threadId,
        isOrigin: true,
        isExplicit: false,
      }
    }
    return { platform: Platform.LOCAL, isOrigin: true, isExplicit: false }
  }

  if (t === 'local') {
    return { platform: Platform.LOCAL, isOrigin: false, isExplicit: false }
  }

  if (t.includes(':')) {
    const parts = t.split(':', 3)
    const platformStr = parts[0]
    try {
      const platform = platformStr as Platform
      // Validate it's a real platform
      if (!Object.values(Platform).includes(platform)) {
        return { platform: Platform.LOCAL, isOrigin: false, isExplicit: false }
      }
      return {
        platform,
        chatId: parts[1] || undefined,
        threadId: parts[2] || undefined,
        isOrigin: false,
        isExplicit: !!parts[1],
      }
    } catch {
      return { platform: Platform.LOCAL, isOrigin: false, isExplicit: false }
    }
  }

  // Just platform name → home channel
  try {
    const platform = t as Platform
    if (Object.values(Platform).includes(platform)) {
      return { platform, isOrigin: false, isExplicit: false }
    }
  } catch { /* fall through */ }

  return { platform: Platform.LOCAL, isOrigin: false, isExplicit: false }
}

// ── Delivery Router ──────────────────────────────────────────────────────────

export class DeliveryRouter {
  private adapters = new Map<Platform, BasePlatformAdapter>()
  private homeChannels = new Map<Platform, HomeChannel>()
  private localOutputDir: string

  constructor(opts: { dataDir: string }) {
    this.localOutputDir = join(opts.dataDir, 'outputs')
    mkdirSync(this.localOutputDir, { recursive: true })
  }

  registerAdapter(platform: Platform, adapter: BasePlatformAdapter): void {
    this.adapters.set(platform, adapter)
  }

  setHomeChannel(channel: HomeChannel): void {
    this.homeChannels.set(channel.platform, channel)
  }

  /** Deliver content to a parsed target. */
  async deliver(target: DeliveryTarget, content: string): Promise<{ success: boolean; error?: string }> {
    // Local delivery — save to file
    if (target.platform === Platform.LOCAL) {
      return this.deliverLocal(content)
    }

    const adapter = this.adapters.get(target.platform)
    if (!adapter) {
      return { success: false, error: `No adapter for platform: ${target.platform}` }
    }

    if (!adapter.isConnected) {
      return { success: false, error: `Platform ${target.platform} is not connected` }
    }

    // Resolve chat ID
    let chatId = target.chatId
    if (!chatId) {
      const home = this.homeChannels.get(target.platform)
      if (home) {
        chatId = home.chatId
      } else {
        return { success: false, error: `No home channel for ${target.platform}` }
      }
    }

    // Truncate if too long
    const truncated = content.length > MAX_PLATFORM_OUTPUT
      ? content.slice(0, TRUNCATED_VISIBLE) + '\n\n[truncated]'
      : content

    const result = await adapter.send(chatId, truncated, target.threadId)
    return { success: result.success, error: result.error ?? undefined }
  }

  /** Deliver to multiple targets. */
  async deliverAll(targets: DeliveryTarget[], content: string): Promise<Array<{ target: DeliveryTarget; success: boolean; error?: string }>> {
    const results = []
    for (const target of targets) {
      const result = await this.deliver(target, content)
      results.push({ target, ...result })
    }
    return results
  }

  private deliverLocal(content: string): { success: boolean } {
    const filename = `output_${Date.now()}.md`
    writeFileSync(join(this.localOutputDir, filename), content)
    return { success: true }
  }
}
