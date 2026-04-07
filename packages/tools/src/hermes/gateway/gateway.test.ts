import { describe, test, expect, mock } from 'bun:test'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import {
  MessageType,
  Platform,
  createMessageEvent,
  describeSource,
  localCliSource,
  isCommand,
  getCommand,
  getCommandArgs,
  defaultPlatformConfig,
  isRetryableError,
  type SessionSource,
  type MessageEvent as MsgEvent,
} from './platform-adapter'
import { parseDeliveryTarget, DeliveryRouter, MAX_PLATFORM_OUTPUT } from './delivery'
import { GatewayRunner, type GatewayConfig } from './gateway-runner'
import { WebhookAdapter } from './webhook-adapter'
import { HomeAssistantAdapter } from './homeassistant-adapter'
import { FeishuAdapter } from './feishu-adapter'

// ── MessageType / Platform enums ─────────────────────────────────────────────

describe('MessageType', () => {
  test('has expected values', () => {
    expect(MessageType.TEXT).toBe('text')
    expect(MessageType.PHOTO).toBe('photo')
    expect(MessageType.COMMAND).toBe('command')
    expect(MessageType.VOICE).toBe('voice')
    expect(MessageType.DOCUMENT).toBe('document')
  })
})

describe('Platform', () => {
  test('has 16 platforms', () => {
    const values = Object.values(Platform)
    expect(values.length).toBe(16)
  })

  test('includes all expected platforms', () => {
    expect(Platform.LOCAL).toBe('local')
    expect(Platform.TELEGRAM).toBe('telegram')
    expect(Platform.DISCORD).toBe('discord')
    expect(Platform.DINGTALK).toBe('dingtalk')
    expect(Platform.WECOM).toBe('wecom')
    expect(Platform.FEISHU).toBe('feishu')
    expect(Platform.WEBHOOK).toBe('webhook')
    expect(Platform.HOMEASSISTANT).toBe('homeassistant')
    expect(Platform.EMAIL).toBe('email')
    expect(Platform.SMS).toBe('sms')
  })
})

// ── SessionSource utilities ──────────────────────────────────────────────────

describe('describeSource', () => {
  test('local source returns CLI terminal', () => {
    expect(describeSource(localCliSource())).toBe('CLI terminal')
  })

  test('describes DM', () => {
    const source: SessionSource = { platform: Platform.TELEGRAM, chatId: '123', chatType: 'dm', userName: 'alice' }
    expect(describeSource(source)).toBe('DM with alice')
  })

  test('describes group', () => {
    const source: SessionSource = { platform: Platform.DISCORD, chatId: '456', chatType: 'group', chatName: 'dev-chat' }
    expect(describeSource(source)).toBe('group: dev-chat')
  })

  test('describes channel', () => {
    const source: SessionSource = { platform: Platform.SLACK, chatId: 'C01', chatType: 'channel', chatName: '#general' }
    expect(describeSource(source)).toBe('channel: #general')
  })

  test('includes thread if present', () => {
    const source: SessionSource = { platform: Platform.SLACK, chatId: 'C01', chatType: 'channel', chatName: '#general', threadId: 'ts123' }
    expect(describeSource(source)).toBe('channel: #general, thread: ts123')
  })
})

describe('localCliSource', () => {
  test('returns local DM source', () => {
    const s = localCliSource()
    expect(s.platform).toBe(Platform.LOCAL)
    expect(s.chatId).toBe('cli')
    expect(s.chatType).toBe('dm')
  })
})

// ── MessageEvent creation ────────────────────────────────────────────────────

describe('createMessageEvent', () => {
  test('creates basic text event', () => {
    const source = localCliSource()
    const event = createMessageEvent('hello', source)
    expect(event.text).toBe('hello')
    expect(event.messageType).toBe(MessageType.TEXT)
    expect(event.source).toBe(source)
    expect(event.mediaUrls).toEqual([])
    expect(event.mediaTypes).toEqual([])
    expect(event.timestamp).toBeInstanceOf(Date)
  })

  test('accepts overrides', () => {
    const source = localCliSource()
    const event = createMessageEvent('img', source, {
      messageType: MessageType.PHOTO,
      mediaUrls: ['https://example.com/img.png'],
      messageId: 'msg-1',
    })
    expect(event.messageType).toBe(MessageType.PHOTO)
    expect(event.mediaUrls).toEqual(['https://example.com/img.png'])
    expect(event.messageId).toBe('msg-1')
  })
})

// ── Command parsing ──────────────────────────────────────────────────────────

describe('isCommand', () => {
  test('detects slash commands', () => {
    const event = createMessageEvent('/help', localCliSource())
    expect(isCommand(event)).toBe(true)
  })

  test('non-commands return false', () => {
    const event = createMessageEvent('hello', localCliSource())
    expect(isCommand(event)).toBe(false)
  })
})

describe('getCommand', () => {
  test('extracts command name', () => {
    const event = createMessageEvent('/help me', localCliSource())
    expect(getCommand(event)).toBe('help')
  })

  test('strips bot mention', () => {
    const event = createMessageEvent('/help@mybot', localCliSource())
    expect(getCommand(event)).toBe('help')
  })

  test('returns null for non-command', () => {
    const event = createMessageEvent('hello', localCliSource())
    expect(getCommand(event)).toBeNull()
  })
})

describe('getCommandArgs', () => {
  test('extracts args after command', () => {
    const event = createMessageEvent('/start deep link', localCliSource())
    expect(getCommandArgs(event)).toBe('deep link')
  })

  test('returns empty for command without args', () => {
    const event = createMessageEvent('/help', localCliSource())
    expect(getCommandArgs(event)).toBe('')
  })

  test('returns full text for non-command', () => {
    const event = createMessageEvent('hello world', localCliSource())
    expect(getCommandArgs(event)).toBe('hello world')
  })
})

// ── PlatformConfig ───────────────────────────────────────────────────────────

describe('defaultPlatformConfig', () => {
  test('creates disabled config by default', () => {
    const config = defaultPlatformConfig()
    expect(config.enabled).toBe(false)
    expect(config.replyToMode).toBe('first')
    expect(config.extra).toEqual({})
  })

  test('accepts overrides', () => {
    const config = defaultPlatformConfig({ enabled: true, token: 'tok123' })
    expect(config.enabled).toBe(true)
    expect(config.token).toBe('tok123')
  })
})

// ── isRetryableError ─────────────────────────────────────────────────────────

describe('isRetryableError', () => {
  test('detects connection errors', () => {
    expect(isRetryableError(new Error('ConnectionError: refused'))).toBe(true)
    expect(isRetryableError(new Error('ConnectionReset by peer'))).toBe(true)
    expect(isRetryableError('network unreachable')).toBe(true)
  })

  test('non-retryable errors return false', () => {
    expect(isRetryableError(new Error('401 Unauthorized'))).toBe(false)
    expect(isRetryableError(new Error('Invalid token'))).toBe(false)
  })
})

// ── DeliveryTarget parsing ───────────────────────────────────────────────────

describe('parseDeliveryTarget', () => {
  test('parses "origin" with source', () => {
    const origin: SessionSource = { platform: Platform.TELEGRAM, chatId: '123', chatType: 'dm' }
    const target = parseDeliveryTarget('origin', origin)
    expect(target.platform).toBe(Platform.TELEGRAM)
    expect(target.chatId).toBe('123')
    expect(target.isOrigin).toBe(true)
  })

  test('parses "origin" without source → local', () => {
    const target = parseDeliveryTarget('origin')
    expect(target.platform).toBe(Platform.LOCAL)
    expect(target.isOrigin).toBe(true)
  })

  test('parses "local"', () => {
    const target = parseDeliveryTarget('local')
    expect(target.platform).toBe(Platform.LOCAL)
    expect(target.isOrigin).toBe(false)
  })

  test('parses "telegram:123456"', () => {
    const target = parseDeliveryTarget('telegram:123456')
    expect(target.platform).toBe(Platform.TELEGRAM)
    expect(target.chatId).toBe('123456')
    expect(target.isExplicit).toBe(true)
  })

  test('parses "telegram:123456:789" with thread', () => {
    const target = parseDeliveryTarget('telegram:123456:789')
    expect(target.platform).toBe(Platform.TELEGRAM)
    expect(target.chatId).toBe('123456')
    expect(target.threadId).toBe('789')
  })

  test('parses bare platform name → home channel lookup', () => {
    const target = parseDeliveryTarget('discord')
    expect(target.platform).toBe(Platform.DISCORD)
    expect(target.chatId).toBeUndefined()
    expect(target.isExplicit).toBe(false)
  })

  test('unknown target falls back to local', () => {
    const target = parseDeliveryTarget('xyzplatform')
    expect(target.platform).toBe(Platform.LOCAL)
  })
})

// ── DeliveryRouter ───────────────────────────────────────────────────────────

describe('DeliveryRouter', () => {
  test('delivers to local saves a file', async () => {
    const dataDir = join(tmpdir(), `qubit-test-delivery-${Date.now()}`)
    mkdirSync(dataDir, { recursive: true })
    const router = new DeliveryRouter({ dataDir })

    const target = parseDeliveryTarget('local')
    const result = await router.deliver(target, 'test output')
    expect(result.success).toBe(true)
    expect(existsSync(join(dataDir, 'outputs'))).toBe(true)
  })

  test('fails for unregistered platform', async () => {
    const dataDir = join(tmpdir(), `qubit-test-delivery-${Date.now()}`)
    const router = new DeliveryRouter({ dataDir })
    const target = parseDeliveryTarget('telegram:123')
    const result = await router.deliver(target, 'hello')
    expect(result.success).toBe(false)
    expect(result.error).toContain('No adapter')
  })
})

// ── WebhookAdapter ───────────────────────────────────────────────────────────

describe('WebhookAdapter', () => {
  test('connects successfully (passive)', async () => {
    const adapter = new WebhookAdapter(defaultPlatformConfig({ enabled: true }))
    const ok = await adapter.connect()
    expect(ok).toBe(true)
    expect(adapter.isConnected).toBe(true)
    await adapter.disconnect()
    expect(adapter.isConnected).toBe(false)
  })

  test('handleIncoming emits message event', () => {
    const adapter = new WebhookAdapter(defaultPlatformConfig({ enabled: true }))
    const received: MsgEvent[] = []
    adapter.setMessageHandler(async (event) => {
      received.push(event)
      return null
    })

    adapter.handleIncoming({
      chatId: 'chat-1',
      text: 'hello from webhook',
      userId: 'user-1',
      callbackUrl: 'https://example.com/callback',
    })

    expect(received).toHaveLength(1)
    expect(received[0].text).toBe('hello from webhook')
    expect(received[0].source.platform).toBe(Platform.WEBHOOK)
    expect(received[0].source.chatId).toBe('chat-1')
  })

  test('send fails without callback URL', async () => {
    const adapter = new WebhookAdapter(defaultPlatformConfig({ enabled: true }))
    await adapter.connect()
    const result = await adapter.send('unknown-chat', 'hello')
    expect(result.success).toBe(false)
    expect(result.error).toContain('No callback URL')
  })
})

// ── HomeAssistantAdapter ─────────────────────────────────────────────────────

describe('HomeAssistantAdapter', () => {
  test('fails without credentials', async () => {
    const adapter = new HomeAssistantAdapter(defaultPlatformConfig({ enabled: true }))
    const ok = await adapter.connect()
    expect(ok).toBe(false)
    expect(adapter.hasFatalError).toBe(true)
    expect(adapter.fatalErrorCode).toBe('HA_NO_CREDENTIALS')
  })

  test('handleConversation emits message event', () => {
    const adapter = new HomeAssistantAdapter(defaultPlatformConfig({
      enabled: true,
      extra: { url: 'http://ha.local:8123', token: 'test-token' },
    }))
    const received: MsgEvent[] = []
    adapter.setMessageHandler(async (event) => {
      received.push(event)
      return null
    })

    adapter.handleConversation({
      text: 'turn on lights',
      conversationId: 'conv-1',
      deviceId: 'device-1',
    })

    expect(received).toHaveLength(1)
    expect(received[0].text).toBe('turn on lights')
    expect(received[0].source.platform).toBe(Platform.HOMEASSISTANT)
  })
})

// ── FeishuAdapter ────────────────────────────────────────────────────────────

describe('FeishuAdapter', () => {
  test('fails without credentials', async () => {
    const adapter = new FeishuAdapter(defaultPlatformConfig({ enabled: true }))
    const ok = await adapter.connect()
    expect(ok).toBe(false)
    expect(adapter.hasFatalError).toBe(true)
    expect(adapter.fatalErrorCode).toBe('FEISHU_NO_CREDENTIALS')
  })

  test('handleEvent emits message event', () => {
    const adapter = new FeishuAdapter(defaultPlatformConfig({
      enabled: true,
      extra: { app_id: 'test', app_secret: 'secret' },
    }))
    const received: MsgEvent[] = []
    adapter.setMessageHandler(async (event) => {
      received.push(event)
      return null
    })

    adapter.handleEvent({
      sender: { sender_id: { user_id: 'u1' }, sender_type: 'user' },
      message: {
        message_id: 'msg-1',
        chat_id: 'oc_123',
        chat_type: 'group',
        content: JSON.stringify({ text: 'hello from feishu' }),
        message_type: 'text',
      },
    })

    expect(received).toHaveLength(1)
    expect(received[0].text).toBe('hello from feishu')
    expect(received[0].source.platform).toBe(Platform.FEISHU)
    expect(received[0].source.chatType).toBe('group')
  })
})

// ── GatewayRunner ────────────────────────────────────────────────────────────

describe('GatewayRunner', () => {
  test('starts with no enabled platforms', async () => {
    const dataDir = join(tmpdir(), `qubit-test-runner-${Date.now()}`)
    const runner = new GatewayRunner({
      dataDir,
      platforms: new Map(),
      messageHandler: async () => null,
    })
    const results = await runner.start()
    expect(results).toHaveLength(0)
    expect(runner.connectedCount).toBe(0)
    await runner.stop()
  })

  test('starts webhook (always-available) adapter', async () => {
    const dataDir = join(tmpdir(), `qubit-test-runner-${Date.now()}`)
    const platforms = new Map<Platform, ReturnType<typeof defaultPlatformConfig>>()
    platforms.set(Platform.WEBHOOK, defaultPlatformConfig({ enabled: true }))

    const runner = new GatewayRunner({
      dataDir,
      platforms,
      messageHandler: async () => null,
    })

    const results = await runner.start()
    expect(results).toHaveLength(1)
    expect(results[0].platform).toBe(Platform.WEBHOOK)
    expect(results[0].connected).toBe(true)
    expect(runner.connectedCount).toBe(1)
    expect(runner.adapterCount).toBe(1)

    const status = runner.status()
    expect(status[0].connected).toBe(true)

    await runner.stop()
  })

  test('skips disabled platforms', async () => {
    const dataDir = join(tmpdir(), `qubit-test-runner-${Date.now()}`)
    const platforms = new Map<Platform, ReturnType<typeof defaultPlatformConfig>>()
    platforms.set(Platform.DINGTALK, defaultPlatformConfig({ enabled: false }))
    platforms.set(Platform.WEBHOOK, defaultPlatformConfig({ enabled: true }))

    const runner = new GatewayRunner({
      dataDir,
      platforms,
      messageHandler: async () => null,
    })

    const results = await runner.start()
    // Only webhook should start (dingtalk disabled)
    expect(results).toHaveLength(1)
    expect(results[0].platform).toBe(Platform.WEBHOOK)
    await runner.stop()
  })

  test('getAdapter returns registered adapter', async () => {
    const dataDir = join(tmpdir(), `qubit-test-runner-${Date.now()}`)
    const platforms = new Map<Platform, ReturnType<typeof defaultPlatformConfig>>()
    platforms.set(Platform.WEBHOOK, defaultPlatformConfig({ enabled: true }))

    const runner = new GatewayRunner({
      dataDir,
      platforms,
      messageHandler: async () => null,
    })

    expect(runner.getAdapter(Platform.WEBHOOK)).toBeDefined()
    expect(runner.getAdapter(Platform.TELEGRAM)).toBeUndefined()
    await runner.stop()
  })

  test('delivery router accessible via getDelivery', async () => {
    const dataDir = join(tmpdir(), `qubit-test-runner-${Date.now()}`)
    const runner = new GatewayRunner({
      dataDir,
      platforms: new Map(),
      messageHandler: async () => null,
    })

    const delivery = runner.getDelivery()
    expect(delivery).toBeDefined()
    await runner.stop()
  })
})
