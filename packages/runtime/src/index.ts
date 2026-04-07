import { createHash } from 'node:crypto'
import type { ToolRegistry } from '@qubit/core'
import type { MemoryStore, SkillManager } from '@qubit/learning'
import type { MemoryEngine, SessionDB } from '@qubit/memory'

export interface RuntimeSource {
  platform: string
  chatId: string
  chatType?: string
  chatName?: string
  userId?: string
  userName?: string
  threadId?: string
}

export interface RuntimeTurnInput {
  text: string
  source: RuntimeSource
}

export interface RuntimeTurnResult {
  sessionId: string
  text: string
}

export interface RuntimeResponderInput {
  text: string
  sessionId: string
  source: RuntimeSource
}

export interface QubitRuntimeOptions {
  tools: ToolRegistry
  memory: MemoryEngine
  sessionDb: SessionDB
  memoryStore?: MemoryStore
  skillManager?: SkillManager
  responder?: (input: RuntimeResponderInput) => Promise<string>
}

function sourceKey(source: RuntimeSource): string {
  return [
    source.platform,
    source.chatId,
    source.threadId ?? '',
    source.userId ?? '',
  ].join(':')
}

function sourceSessionId(source: RuntimeSource): string {
  return createHash('sha256').update(sourceKey(source)).digest('hex').slice(0, 32)
}

function defaultReply(source: RuntimeSource): string {
  const label = source.chatName ?? source.userName ?? source.chatId
  return `Qubit is online. Unified runtime is active for ${label}.`
}

export class QubitRuntime {
  private readonly tools: ToolRegistry
  private readonly memory: MemoryEngine
  private readonly sessionDb: SessionDB
  private readonly memoryStore?: MemoryStore
  private readonly skillManager?: SkillManager
  private readonly responder?: (input: RuntimeResponderInput) => Promise<string>

  constructor(options: QubitRuntimeOptions) {
    this.tools = options.tools
    this.memory = options.memory
    this.sessionDb = options.sessionDb
    this.memoryStore = options.memoryStore
    this.skillManager = options.skillManager
    this.responder = options.responder
  }

  get toolCount(): number {
    return this.tools.list().length
  }

  async handleTextTurn(input: RuntimeTurnInput): Promise<RuntimeTurnResult> {
    const sessionId = sourceSessionId(input.source)
    const source = input.source.platform

    this.sessionDb.ensureSession(sessionId, source)
    this.sessionDb.appendMessage({
      sessionId,
      role: 'user',
      content: input.text,
    })

    await this.tryStoreInboundMemory(sessionId, input)

    const text = this.responder
      ? await this.responder({ text: input.text, sessionId, source: input.source })
      : defaultReply(input.source)

    this.sessionDb.appendMessage({
      sessionId,
      role: 'assistant',
      content: text,
    })

    await this.tryStoreOutboundMemory(sessionId, input.source, text)

    return { sessionId, text }
  }

  private async tryStoreInboundMemory(sessionId: string, input: RuntimeTurnInput): Promise<void> {
    try {
      await this.memory.storeMemory(input.text, {
        source: input.source.platform,
        sessionId,
        metadata: {
          direction: 'inbound',
          chatId: input.source.chatId,
          chatType: input.source.chatType,
          userId: input.source.userId,
          threadId: input.source.threadId,
        },
      })
    } catch (error) {
      console.warn('[Qubit Runtime] Failed to store inbound memory:', error)
    }
  }

  private async tryStoreOutboundMemory(
    sessionId: string,
    source: RuntimeSource,
    text: string,
  ): Promise<void> {
    try {
      await this.memory.storeMemory(text, {
        source: source.platform,
        sessionId,
        metadata: {
          direction: 'outbound',
          chatId: source.chatId,
          chatType: source.chatType,
          userId: source.userId,
          threadId: source.threadId,
        },
      })
    } catch (error) {
      console.warn('[Qubit Runtime] Failed to store outbound memory:', error)
    }
  }

  describeState(): Record<string, unknown> {
    return {
      toolCount: this.tools.list().length,
      memorySnapshotLoaded: Boolean(this.memoryStore),
      skillManagerAttached: Boolean(this.skillManager),
    }
  }
}
