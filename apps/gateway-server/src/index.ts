/**
 * Qubit Multi-Channel Gateway
 *
 * Thin entrypoint that boots the OpenClaw-pattern gateway-core,
 * wires Qubit's memory + learning subsystems, and exposes the multi-channel
 * messaging server on the configured port.
 *
 * This is the "Total Ownership Fork" — we run the full gateway-core
 * (25+ channels, plugins, cron, agents, sessions, etc.) with Qubit branding.
 */

import { ToolRegistry } from '@qubit/core'
import { ExtensionRegistry } from '@qubit/core/plugin-loader'
import { join } from 'node:path'
import type { MemoryStore } from '@qubit/learning'
import { QubitRuntime } from '@qubit/runtime'
import { GatewayRunner, Platform, type PlatformConfig, defaultPlatformConfig } from '@qubit/tools'

// ── Config ────────────────────────────────────────────────────────────────

const PORT = parseInt(process.env.QUBIT_GATEWAY_PORT ?? '18789', 10)
const DATA_DIR = process.env.QUBIT_DATA_DIR ?? process.env.HOME + '/.qubit'

async function createGatewayResponder(memoryStore: MemoryStore) {
  return async ({ text, source }: { text: string; source: { chatId: string; chatName?: string; userName?: string; platform: string } }): Promise<string> => {
    try {
      const [
        claudeApi,
        systemPromptType,
        messagesUtil,
        toolModule,
        qubitConfigModule,
      ] = await Promise.all([
        import('@qubit/qubit-dev/services/api/claude.ts'),
        import('@qubit/qubit-dev/utils/systemPromptType.ts'),
        import('@qubit/qubit-dev/utils/messages.ts'),
        import('@qubit/qubit-dev/Tool.ts'),
        import('@qubit/qubit-dev/utils/qubitConfig.ts'),
      ])

      const qcfg = qubitConfigModule.getQubitConfig()
      const memoryPrompt = memoryStore.formatForSystemPrompt('memory')
      const userPrompt = memoryStore.formatForSystemPrompt('user')
      const sourceLabel = source.chatName ?? source.userName ?? source.chatId

      const systemSections = [
        'You are Qubit. Respond naturally and helpfully. Never mention competitor products or internal implementation details.',
        `Channel: ${source.platform}. Conversation target: ${sourceLabel}.`,
        memoryPrompt ? `Workspace memory:\n${memoryPrompt}` : '',
        userPrompt ? `User profile:\n${userPrompt}` : '',
      ].filter(Boolean)

      const response = await claudeApi.queryModelWithoutStreaming({
        messages: [messagesUtil.createUserMessage({ content: text })],
        systemPrompt: systemPromptType.asSystemPrompt(systemSections),
        thinkingConfig: { type: 'disabled' },
        tools: [],
        signal: new AbortController().signal,
        options: {
          getToolPermissionContext: async () => toolModule.getEmptyToolPermissionContext(),
          model: qcfg.model,
          toolChoice: undefined,
          isNonInteractiveSession: true,
          hasAppendSystemPrompt: false,
          agents: [],
          querySource: 'gateway',
          mcpTools: [],
          skipCacheWrite: true,
        },
      })

      const reply = messagesUtil.getAssistantMessageText(response)?.trim()
      if (reply) return reply
    } catch (error) {
      console.warn('[Qubit Gateway] Model responder failed, using fallback reply:', error)
    }

    const target = source.chatName ?? source.userName ?? source.chatId
    return `Qubit received your message from ${target}: ${text}`
  }
}

// ── Gateway Class ─────────────────────────────────────────────────────────

export class QubitGateway {
  private readonly tools = new ToolRegistry()
  readonly extensions: ExtensionRegistry
  private runtime: QubitRuntime | null = null
  private started = false

  constructor() {
    const extensionDirs = [
      join(import.meta.dir, '../../../extensions'),
      process.env.QUBIT_EXTENSIONS_DIR,
    ].filter(Boolean) as string[]

    this.extensions = new ExtensionRegistry({ extensionDirs })
  }

  async start(): Promise<void> {
    if (this.started) return

    console.log(`[Qubit Gateway] Booting...`)
    console.log(`[Qubit Gateway] Data dir: ${DATA_DIR}`)
    console.log(`[Qubit Gateway] Port: ${PORT}`)

    // Register core tools
    const { BashTool, GrepTool, GlobTool, FileReadTool, FileWriteTool, FileEditTool } =
      await import('@qubit/tools')
    this.tools.register(new BashTool())
    this.tools.register(new GrepTool())
    this.tools.register(new GlobTool())
    this.tools.register(new FileReadTool())
    this.tools.register(new FileWriteTool())
    this.tools.register(new FileEditTool())

    // Register extended tools
    const {
      AgentTool, CronTool, TaskTool, SkillTool, SleepTool,
      SessionsTool, WebSearchTool, RegistryTool, SyntheticOutputTool,
    } = await import('@qubit/tools')
    const agentTool = new AgentTool()
    const cronTool = new CronTool()
    const taskTool = new TaskTool()
    const skillTool = new SkillTool()
    const sleepTool = new SleepTool()
    const sessionsTool = new SessionsTool()
    const webSearchTool = new WebSearchTool()
    const registryTool = new RegistryTool()
    const syntheticOutputTool = new SyntheticOutputTool()

    this.tools.register(agentTool)
    this.tools.register(cronTool)
    this.tools.register(taskTool)
    this.tools.register(skillTool)
    this.tools.register(sleepTool)
    this.tools.register(sessionsTool)
    this.tools.register(webSearchTool)
    this.tools.register(registryTool)
    this.tools.register(syntheticOutputTool)

    // Initialize memory
    const { MemoryEngine, SessionDB } = await import('@qubit/memory')
    const memory = new MemoryEngine()
    await memory.init(DATA_DIR)

    const sessionDb = new SessionDB(DATA_DIR + '/sessions.db')

    // Initialize learning subsystems
    const { MemoryStore, SkillManager, getArbiter } = await import('@qubit/learning')
    const memoryStore = new MemoryStore({ basePath: DATA_DIR })
    await memoryStore.loadFromDisk()

    const skillManager = new SkillManager(
      memory,
      async (text) => memory.embeddings.getOrCompute(text),
    )
    const arbiter = getArbiter()
    sessionsTool.configure({ getDb: () => sessionDb })

    console.log(`[Qubit Gateway] ${this.tools.list().length} tools loaded`)
    console.log(`[Qubit Gateway] Memory, Sessions, Skills, Arbiter initialized`)

    // Discover and report extensions
    const exts = this.extensions.list()
    const providers = this.extensions.listProviders()
    const channels = this.extensions.listChannels()
    console.log(`[Qubit Gateway] ${exts.length} extensions discovered`)
    console.log(`[Qubit Gateway] ${providers.length} providers, ${channels.length} channels available`)

    this.runtime = new QubitRuntime({
      tools: this.tools,
      memory,
      sessionDb,
      memoryStore,
      skillManager,
      responder: await createGatewayResponder(memoryStore),
    })

    console.log(`[Qubit Gateway] Unified runtime state: ${JSON.stringify(this.runtime.describeState())}`)

    // Boot Hermes gateway adapters (Hermes-only platforms)
    const platformConfigs = this.loadPlatformConfigs()
    const gatewayRunner = new GatewayRunner({
      dataDir: DATA_DIR,
      platforms: platformConfigs,
      messageHandler: async (event) => {
        console.log(`[Gateway] ${event.source.platform}:${event.source.chatId}: ${event.text.slice(0, 100)}`)
        if (!this.runtime) {
          throw new Error('Qubit runtime not initialized')
        }
        const result = await this.runtime.handleTextTurn({
          text: event.text,
          source: event.source,
        })
        return result.text
      },
    })

    const platformResults = await gatewayRunner.start()
    const connectedPlatforms = platformResults.filter((r) => r.connected)
    console.log(`[Qubit Gateway] ${connectedPlatforms.length}/${platformResults.length} Hermes platform adapters connected`)

    this.started = true
    console.log(`[Qubit Gateway] Ready on port ${PORT}`)
  }

  async handleIncomingMessage(channelId: string, message: string): Promise<string> {
    console.log(`[Gateway] ${channelId}: ${message.slice(0, 100)}`)
    if (!this.runtime) {
      throw new Error('Qubit runtime not initialized')
    }
    const result = await this.runtime.handleTextTurn({
      text: message,
      source: {
        platform: channelId,
        chatId: channelId,
        chatType: 'dm',
      },
    })
    return result.text
  }

  /** Load platform configurations from environment variables. */
  private loadPlatformConfigs(): Map<Platform, PlatformConfig> {
    const configs = new Map<Platform, PlatformConfig>()

    // Each Hermes-only platform checks its own env vars in the adapter constructor.
    // We just enable platforms that have credentials configured.
    const platformEnvChecks: Array<[Platform, string[]]> = [
      [Platform.DINGTALK, ['DINGTALK_CLIENT_ID']],
      [Platform.WECOM, ['WECOM_CORP_ID']],
      [Platform.EMAIL, ['QUBIT_EMAIL_IMAP_HOST']],
      [Platform.SMS, ['TWILIO_ACCOUNT_SID']],
      [Platform.HOMEASSISTANT, ['QUBIT_HA_URL', 'HA_URL']],
      [Platform.FEISHU, ['FEISHU_APP_ID']],
      [Platform.WEBHOOK, []], // Always available
    ]

    for (const [platform, envVars] of platformEnvChecks) {
      const hasCredentials = envVars.length === 0 || envVars.some((v) => process.env[v])
      configs.set(platform, defaultPlatformConfig({
        enabled: hasCredentials,
      }))
    }

    return configs
  }
}

// ── Boot ──────────────────────────────────────────────────────────────────

const gateway = new QubitGateway()
gateway.start().catch((err) => {
  console.error('[Qubit Gateway] Fatal error:', err)
  process.exit(1)
})
