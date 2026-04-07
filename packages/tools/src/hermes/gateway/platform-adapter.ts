/**
 * Platform adapter base types — TypeScript port of
 * srcodes/hermes-agent/gateway/platforms/base.py
 *
 * Provides:
 * - MessageType enum
 * - MessageEvent interface (normalized incoming message)
 * - SendResult interface
 * - SessionSource interface
 * - BasePlatformAdapter abstract class
 * - Media cache utilities
 */

import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'

// ── Enums ────────────────────────────────────────────────────────────────────

export enum MessageType {
  TEXT = 'text',
  LOCATION = 'location',
  PHOTO = 'photo',
  VIDEO = 'video',
  AUDIO = 'audio',
  VOICE = 'voice',
  DOCUMENT = 'document',
  STICKER = 'sticker',
  COMMAND = 'command',
}

export enum Platform {
  LOCAL = 'local',
  TELEGRAM = 'telegram',
  DISCORD = 'discord',
  WHATSAPP = 'whatsapp',
  SLACK = 'slack',
  SIGNAL = 'signal',
  MATTERMOST = 'mattermost',
  MATRIX = 'matrix',
  HOMEASSISTANT = 'homeassistant',
  EMAIL = 'email',
  SMS = 'sms',
  DINGTALK = 'dingtalk',
  API_SERVER = 'api_server',
  WEBHOOK = 'webhook',
  FEISHU = 'feishu',
  WECOM = 'wecom',
}

// ── Interfaces ───────────────────────────────────────────────────────────────

export interface SessionSource {
  platform: Platform
  chatId: string
  chatName?: string
  chatType: 'dm' | 'group' | 'channel' | 'thread'
  userId?: string
  userName?: string
  threadId?: string
  chatTopic?: string
  userIdAlt?: string
  chatIdAlt?: string
}

export function describeSource(source: SessionSource): string {
  if (source.platform === Platform.LOCAL) return 'CLI terminal'
  const parts: string[] = []
  if (source.chatType === 'dm') {
    parts.push(`DM with ${source.userName ?? source.userId ?? 'user'}`)
  } else if (source.chatType === 'group') {
    parts.push(`group: ${source.chatName ?? source.chatId}`)
  } else if (source.chatType === 'channel') {
    parts.push(`channel: ${source.chatName ?? source.chatId}`)
  } else {
    parts.push(source.chatName ?? source.chatId)
  }
  if (source.threadId) parts.push(`thread: ${source.threadId}`)
  return parts.join(', ')
}

export function localCliSource(): SessionSource {
  return { platform: Platform.LOCAL, chatId: 'cli', chatName: 'CLI terminal', chatType: 'dm' }
}

export interface MessageEvent {
  text: string
  messageType: MessageType
  source: SessionSource
  rawMessage?: unknown
  messageId?: string
  mediaUrls: string[]
  mediaTypes: string[]
  replyToMessageId?: string
  replyToText?: string
  autoSkill?: string
  timestamp: Date
}

export function createMessageEvent(text: string, source: SessionSource, overrides?: Partial<MessageEvent>): MessageEvent {
  return {
    text,
    messageType: MessageType.TEXT,
    source,
    mediaUrls: [],
    mediaTypes: [],
    timestamp: new Date(),
    ...overrides,
  }
}

export function isCommand(event: MessageEvent): boolean {
  return event.text.startsWith('/')
}

export function getCommand(event: MessageEvent): string | null {
  if (!isCommand(event)) return null
  const parts = event.text.split(/\s+/, 1)
  let cmd = parts[0].slice(1).toLowerCase()
  if (cmd.includes('@')) cmd = cmd.split('@', 1)[0]
  return cmd
}

export function getCommandArgs(event: MessageEvent): string {
  if (!isCommand(event)) return event.text
  const parts = event.text.split(/\s+/, 2)
  return parts.length > 1 ? event.text.slice(parts[0].length).trim() : ''
}

export interface SendResult {
  success: boolean
  messageId?: string
  error?: string
  rawResponse?: unknown
  retryable: boolean
}

// ── Platform Config ──────────────────────────────────────────────────────────

export interface HomeChannel {
  platform: Platform
  chatId: string
  name: string
}

export interface SessionResetPolicy {
  mode: 'daily' | 'idle' | 'both' | 'none'
  atHour: number
  idleMinutes: number
  notify: boolean
  notifyExcludePlatforms: Platform[]
}

export const DEFAULT_RESET_POLICY: SessionResetPolicy = {
  mode: 'both',
  atHour: 4,
  idleMinutes: 1440,
  notify: true,
  notifyExcludePlatforms: [Platform.API_SERVER, Platform.WEBHOOK],
}

export interface PlatformConfig {
  enabled: boolean
  token?: string
  apiKey?: string
  homeChannel?: HomeChannel
  replyToMode: 'off' | 'first' | 'all'
  extra: Record<string, unknown>
}

export function defaultPlatformConfig(overrides?: Partial<PlatformConfig>): PlatformConfig {
  return {
    enabled: false,
    replyToMode: 'first',
    extra: {},
    ...overrides,
  }
}

// ── Media Cache ──────────────────────────────────────────────────────────────

const DATA_DIR = process.env.QUBIT_DATA_DIR ?? (process.env.HOME + '/.qubit')

function ensureCacheDir(subdir: string): string {
  const dir = join(DATA_DIR, 'cache', subdir)
  mkdirSync(dir, { recursive: true })
  return dir
}

export function cacheMediaFromBytes(data: Uint8Array, category: 'images' | 'audio' | 'documents', ext: string, originalName?: string): string {
  const dir = ensureCacheDir(category)
  const prefix = category === 'documents' ? 'doc' : category === 'audio' ? 'audio' : 'img'
  const uid = randomUUID().replace(/-/g, '').slice(0, 12)
  const safeName = originalName
    ? originalName.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 100)
    : undefined
  const filename = safeName ? `${prefix}_${uid}_${safeName}` : `${prefix}_${uid}${ext}`
  const filepath = join(dir, filename)

  // Path traversal check
  if (!filepath.startsWith(dir)) {
    throw new Error(`Path traversal rejected: ${originalName}`)
  }

  writeFileSync(filepath, data)
  return filepath
}

export function cleanupCache(category: 'images' | 'audio' | 'documents', maxAgeHours = 24): number {
  const dir = ensureCacheDir(category)
  const cutoff = Date.now() - maxAgeHours * 3600_000
  let removed = 0

  try {
    for (const name of readdirSync(dir)) {
      const filepath = join(dir, name)
      try {
        const st = statSync(filepath)
        if (st.isFile() && st.mtimeMs < cutoff) {
          unlinkSync(filepath)
          removed++
        }
      } catch { /* skip */ }
    }
  } catch { /* dir may not exist */ }

  return removed
}

// ── Retryable error patterns ─────────────────────────────────────────────────

const RETRYABLE_PATTERNS = [
  'connecterror', 'connectionerror', 'connectionreset', 'connectionrefused',
  'connecttimeout', 'network', 'broken pipe', 'remotedisconnected', 'eoferror',
]

export function isRetryableError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase()
  return RETRYABLE_PATTERNS.some((p) => msg.includes(p))
}

// ── Message handler type ─────────────────────────────────────────────────────

export type MessageHandler = (event: MessageEvent) => Promise<string | null>

// ── Base Platform Adapter ────────────────────────────────────────────────────

export type FatalErrorHandler = (adapter: BasePlatformAdapter) => void | Promise<void>

export abstract class BasePlatformAdapter {
  readonly config: PlatformConfig
  readonly platform: Platform

  private _messageHandler: MessageHandler | null = null
  private _running = false
  private _fatalErrorCode: string | null = null
  private _fatalErrorMessage: string | null = null
  private _fatalErrorRetryable = true
  private _fatalErrorHandler: FatalErrorHandler | null = null

  /** Active sessions for interrupt support. Key = session key. */
  protected readonly activeSessions = new Map<string, AbortController>()
  /** Queued unprocessed messages. Key = session key. */
  protected readonly pendingMessages = new Map<string, MessageEvent>()
  /** Chats where auto-TTS is disabled. */
  protected readonly autoTtsDisabledChats = new Set<string>()

  constructor(config: PlatformConfig, platform: Platform) {
    this.config = config
    this.platform = platform
  }

  // ── State ────────────────────────────────────────────────────────────────

  get hasFatalError(): boolean { return this._fatalErrorMessage !== null }
  get fatalErrorMessage(): string | null { return this._fatalErrorMessage }
  get fatalErrorCode(): string | null { return this._fatalErrorCode }
  get fatalErrorRetryable(): boolean { return this._fatalErrorRetryable }
  get isConnected(): boolean { return this._running }
  get name(): string { return this.platform.charAt(0).toUpperCase() + this.platform.slice(1) }

  setFatalErrorHandler(handler: FatalErrorHandler): void {
    this._fatalErrorHandler = handler
  }

  setMessageHandler(handler: MessageHandler): void {
    this._messageHandler = handler
  }

  protected get messageHandler(): MessageHandler | null {
    return this._messageHandler
  }

  protected markConnected(): void {
    this._running = true
    this._fatalErrorCode = null
    this._fatalErrorMessage = null
    this._fatalErrorRetryable = true
  }

  protected markDisconnected(): void {
    this._running = false
  }

  protected setFatalError(code: string, message: string, retryable: boolean): void {
    this._running = false
    this._fatalErrorCode = code
    this._fatalErrorMessage = message
    this._fatalErrorRetryable = retryable
  }

  protected async notifyFatalError(): Promise<void> {
    const handler = this._fatalErrorHandler
    if (!handler) return
    await handler(this)
  }

  // ── Abstract methods ───────────────────────────────────────────────────

  /** Connect to the platform. Returns true on success. */
  abstract connect(): Promise<boolean>

  /** Disconnect gracefully. */
  abstract disconnect(): Promise<void>

  /** Send a message to a chat. */
  abstract send(chatId: string, content: string, replyTo?: string, metadata?: Record<string, unknown>): Promise<SendResult>

  // ── Retry helper ────────────────────────────────────────────────────────

  protected async sendWithRetry(chatId: string, content: string, replyTo?: string, maxRetries = 2): Promise<SendResult> {
    let lastResult: SendResult = { success: false, retryable: false }
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      lastResult = await this.send(chatId, content, replyTo)
      if (lastResult.success || !lastResult.retryable) return lastResult
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)))
      }
    }
    return lastResult
  }
}
