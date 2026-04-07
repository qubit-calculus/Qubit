/**
 * Plugin SDK — Qubit extension entry point factories.
 * Ported from openclaw/src/plugin-sdk/plugin-entry.ts + core.ts
 *
 * Every extension exports a default created by one of:
 *   definePluginEntry()          — providers, tools, search, memory, infra
 *   defineChannelPluginEntry()   — messaging channels (Telegram, Slack, etc.)
 */

import { z } from 'zod'

// ── Plugin Config Schema ─────────────────────────────────────────────────────

export type PluginConfigSchema = z.ZodTypeAny

export const emptyPluginConfigSchema = z.object({}).strict()

// ── Plugin API ───────────────────────────────────────────────────────────────

/**
 * API surface injected into every plugin's register() call.
 * Plugins call methods on this to register their capabilities.
 */
export interface PluginApi {
  /** Register a tool factory */
  registerTool(factory: ToolFactory, opts?: { name?: string; names?: string[] }): void
  /** Register a web search provider */
  registerWebSearchProvider(provider: WebSearchProvider): void
  /** Register a memory runtime */
  registerMemoryRuntime(runtime: MemoryRuntime): void
  /** Register a memory prompt section builder */
  registerMemoryPromptSection(builder: PromptSectionBuilder): void
  /** Register a memory flush plan */
  registerMemoryFlushPlan(plan: MemoryFlushPlan): void
  /** Register an embedding provider */
  registerEmbeddingProvider(id: string, provider: EmbeddingProvider): void
  /** Register CLI commands */
  registerCli(setup: CliSetup, opts?: { descriptors?: CliDescriptor[] }): void
  /** Register an HTTP route */
  registerHttpRoute(route: HttpRoute): void
  /** Register a media understanding provider */
  registerMediaUnderstandingProvider(provider: MediaUnderstandingProvider): void
  /** Register a speech provider */
  registerSpeechProvider(provider: SpeechProvider): void
  /** Register a realtime transcription provider */
  registerRealtimeTranscriptionProvider(provider: RealtimeTranscriptionProvider): void
  /** Register a plugin service */
  registerService(service: PluginService): void

  /** Current resolved config */
  readonly config: Record<string, unknown>
  /** This plugin's config slice */
  readonly pluginConfig: Record<string, unknown>
  /** Plugin logger */
  readonly logger: PluginLogger
}

// ── Capability Interfaces ────────────────────────────────────────────────────

export interface ToolFactory {
  (ctx: ToolContext): AgentTool
}

export interface AgentTool {
  name: string
  description: string
  parameters?: Record<string, unknown>
  execute(input: Record<string, unknown>): Promise<unknown>
}

export interface ToolContext {
  config: Record<string, unknown>
  sessionKey: string
}

export interface WebSearchProvider {
  id: string
  name: string
  search(query: string, opts?: Record<string, unknown>): Promise<SearchResult[]>
}

export interface SearchResult {
  title: string
  url: string
  snippet: string
}

export interface MemoryRuntime {
  search(query: string, limit?: number): Promise<unknown[]>
  add(content: string, metadata?: Record<string, unknown>): Promise<void>
}

export type PromptSectionBuilder = (ctx: Record<string, unknown>) => string | null
export type MemoryFlushPlan = (ctx: Record<string, unknown>) => unknown

export interface EmbeddingProvider {
  embed(texts: string[]): Promise<number[][]>
  dimensions: number
}

export interface MediaUnderstandingProvider {
  id: string
  understand(input: unknown): Promise<unknown>
}

export interface SpeechProvider {
  id: string
  synthesize(text: string, opts?: Record<string, unknown>): Promise<Uint8Array>
}

export interface RealtimeTranscriptionProvider {
  id: string
  transcribe(audio: Uint8Array, opts?: Record<string, unknown>): Promise<string>
}

export interface PluginService {
  id: string
  start(ctx: Record<string, unknown>): Promise<void>
  stop?(): Promise<void>
}

export type CliSetup = (ctx: { program: unknown }) => void

export interface CliDescriptor {
  name: string
  description: string
  hasSubcommands?: boolean
}

export interface HttpRoute {
  path: string
  auth?: 'plugin' | 'none' | 'bearer'
  match?: 'exact' | 'prefix'
  handler: (req: Request) => Promise<Response> | Response
}

export interface PluginLogger {
  info(msg: string, ...args: unknown[]): void
  warn(msg: string, ...args: unknown[]): void
  error(msg: string, ...args: unknown[]): void
  debug(msg: string, ...args: unknown[]): void
}

// ── Channel Adapters ─────────────────────────────────────────────────────────

export interface ChannelPlugin {
  id: string
  label: string
  messaging?: ChannelMessagingAdapter
  outbound?: ChannelOutboundAdapter
  security?: ChannelSecurityAdapter
  pairing?: ChannelPairingAdapter
  threading?: ChannelThreadingAdapter
  meta?: ChannelMeta
}

export interface ChannelMessagingAdapter {
  poll?(input: unknown): Promise<unknown>
  sendMessage?(chatId: string, text: string, opts?: unknown): Promise<unknown>
}

export interface ChannelOutboundAdapter {
  deliver?(route: unknown, payload: unknown): Promise<unknown>
}

export interface ChannelSecurityAdapter {
  validateRequest?(req: Request): Promise<boolean>
}

export interface ChannelPairingAdapter {
  idLabel?: string
  normalizeAllowEntry?(entry: string): string
  notifyApproval?(ctx: unknown): Promise<void>
}

export interface ChannelThreadingAdapter {
  resolveReplyToMode?(ctx: unknown): unknown
}

export interface ChannelMeta {
  supportsEdits?: boolean
  supportsReactions?: boolean
  supportsPolls?: boolean
  maxMessageLength?: number
}

// ── Entry Definitions ────────────────────────────────────────────────────────

export interface DefinedPluginEntry {
  id: string
  name: string
  description: string
  kind?: PluginKind
  configSchema: PluginConfigSchema
  register: (api: PluginApi) => void
}

export interface DefinedChannelPluginEntry {
  id: string
  name: string
  description: string
  channelPlugin: ChannelPlugin
  configSchema: PluginConfigSchema
  setRuntime?: (runtime: unknown) => void
  registerCliMetadata?: (api: PluginApi) => void
  registerFull?: (api: PluginApi) => void
}

export type PluginKind =
  | 'provider'
  | 'channel'
  | 'search'
  | 'memory'
  | 'media'
  | 'speech'
  | 'transcription'
  | 'infra'
  | 'tool'

// ── Factory Functions ────────────────────────────────────────────────────────

export interface DefinePluginEntryOptions {
  id: string
  name: string
  description: string
  kind?: PluginKind
  configSchema?: PluginConfigSchema | (() => PluginConfigSchema)
  register: (api: PluginApi) => void
}

/**
 * Define a non-channel plugin entry (providers, tools, search, memory, infra).
 */
export function definePluginEntry(opts: DefinePluginEntryOptions): DefinedPluginEntry {
  let _schema: PluginConfigSchema | undefined
  const getSchema = (): PluginConfigSchema => {
    if (!_schema) {
      _schema = typeof opts.configSchema === 'function'
        ? opts.configSchema()
        : (opts.configSchema ?? emptyPluginConfigSchema)
    }
    return _schema
  }

  return {
    id: opts.id,
    name: opts.name,
    description: opts.description,
    kind: opts.kind,
    get configSchema() { return getSchema() },
    register: opts.register,
  }
}

export interface DefineChannelPluginEntryOptions {
  id: string
  name: string
  description: string
  plugin: ChannelPlugin
  configSchema?: PluginConfigSchema | (() => PluginConfigSchema)
  setRuntime?: (runtime: unknown) => void
  registerCliMetadata?: (api: PluginApi) => void
  registerFull?: (api: PluginApi) => void
}

/**
 * Define a channel plugin entry (Telegram, Slack, Discord, etc.).
 */
export function defineChannelPluginEntry(
  opts: DefineChannelPluginEntryOptions,
): DefinedChannelPluginEntry {
  let _schema: PluginConfigSchema | undefined
  const getSchema = (): PluginConfigSchema => {
    if (!_schema) {
      _schema = typeof opts.configSchema === 'function'
        ? opts.configSchema()
        : (opts.configSchema ?? emptyPluginConfigSchema)
    }
    return _schema
  }

  return {
    id: opts.id,
    name: opts.name,
    description: opts.description,
    channelPlugin: opts.plugin,
    get configSchema() { return getSchema() },
    setRuntime: opts.setRuntime,
    registerCliMetadata: opts.registerCliMetadata,
    registerFull: opts.registerFull,
  }
}
