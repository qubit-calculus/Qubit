import { describe, test, expect, mock, beforeEach } from 'bun:test'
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
  DEFAULT_RESET_POLICY,
  type SessionSource,
  type MessageEvent as MsgEvent,
} from './platform-adapter'
import { parseDeliveryTarget, DeliveryRouter } from './delivery'
import { GatewayRunner, type GatewayConfig } from './gateway-runner'
import { WebhookAdapter } from './webhook-adapter'
import { HomeAssistantAdapter } from './homeassistant-adapter'
import { FeishuAdapter } from './feishu-adapter'

// ── MessageType ──────────────────────────────────────────────────────────────

describe('MessageType', () => {
  test('has expected values', () => {
    expect(MessageType.TEXT).toBe('text')
    expect(MessageType.PHOTO).toBe('photo')
    expect(MessageType.AUDIO).toBe('audio')
    expect(MessageType.COMMAND).toBe('command')
    expect(MessageType.VOICE).toBe('voice')
    expect(MessageType.DOCUMENT).toBe('document')
  })
})

// ── Platform ─────────────────────────────────────────────────────────────────

describe('Platform', () => {
  test('has 16 values', () => {
    const values = Object.values(Platform)
    expect(values.length).toBe(16)
  })

  test('includes all expected platforms', () => {
    expect(Platform.LOCAL).toBe('local')
    expect(Platform.TELEGRAM).toBe('telegram')
    expect(Platform.DISCORD).toBe('discord')
    expect(Platform.WHATSAPP).toBe('whatsapp')
    expect(Platform.SLACK).toBe('slack')
    expect(Platform.SIGNAL).toBe('signal')
    expect(Platform.DINGTALK).toBe('dingtalk')
    expect(Platform.WECOM).toBe('wecom')
    expect(Platform.FEISHU).toBe('feishu')
    expect(Platform.EMAIL).toBe('email')
    expect(Platform.SMS).toBe('sms')
    expect(Platform.WEBHOOK).toBe('webhook')
    expect(Platform.HOMEASSISTANT).toBe('homeassistant')
  })
})

// ── SessionSource & helpers ──────────────────────────────────────────────────

describe('SessionSource', () => {
  test('localCliSource creates local DM', () => {
    const src = localCliSource()
    expect(src.platform).toBe(Platform.LOCAL)
    expect(src.chatType).toBe('dm')
    expect(src.chatId).toBe('cli')
  })

  test('describeSource for local', () => {
    const src = localCliSource()
    expect(describeSource(src)).toBe('CLI terminal')
  })

  test('describeSource for DM', () => {
    const src: SessionSource = { platform: Platform.TELEGRAM, chatId: '123', chatType: 'dm', userName: 'Alice' }
    expect(describeSource(src)).toContain('Alice')
  })

  test('describeSource for group', () => {
    const src: SessionSource = { platform: Platform.DISCORD, chatId: 'ch1', chatType: 'group', chatName: 'dev' }
    expect(describeSource(src)).toContain('dev')
  })

  test('describeSource includes thread', () => {
    const src: SessionSource = { platform: Platform.SLACK, chatId: 'ch', chatType: 'channel', chatName: '#general', threadId: 'ts123' }
    expect(describeSource(src)).toContain('ts123')
  })
})

// ── MessageEvent ─────────────────────────────────────────────────────────────

describe('createMessageEvent', () => {
  test('creates event with defaults', () => {
    const src = localCliSource()
    const ev = createMessageEvent('hello', src)
    expect(ev.text).toBe('hello')
    expect(ev.messageType).toBe(MessageType.TEXT)
    expect(ev.source).toBe(src)
    expect(ev.mediaUrls).toEqual([])
    expect(ev.timestamp).toBeInstanceOf(Date)
  })

  test('applies overrides', () => {
    const src = localCliSource()
    const ev = createMessageEvent('hello', src, {
      messageType: MessageType.PHOTO,
      messageId: 'msg123',
      mediaUrls: ['http://example.com/img.jpg'],
    })
    expect(ev.messageType).toBe(MessageType.PHOTO)
    expect(ev.messageId).toBe('msg123')
    expect(ev.mediaUrls).toHaveLength(1)
  })
})

// ── Command parsing ──────────────────────────────────────────────────────────

describe('command parsing', () => {
  const src = localCliSource()

  test('isCommand for /help', () => {
    const ev = createMessageEvent('/help', src)
    expect(isCommand(ev)).toBe(true)
  })

  test('isCommand for regular text', () => {
    const ev = createMessageEvent('regular text', src)
    expect(isCommand(ev)).toBe(false)
  })

  test('getCommand extracts command name', () => {
    const ev = createMessageEvent('/start param1 param2', src)
    expect(getCommand(ev)).toBe('start')
  })

  test('getCommand strips @botname', () => {
    const ev = createMessageEvent('/help@mybot', src)
    expect(getCommand(ev)).toBe('help')
  })

  test('getCommand returns null for non-command', () => {
    const ev = createMessageEvent('plain text', src)
    expect(getCommand(ev)).toBeNull()
  })

  test('getCommandArgs extracts arguments', () => {
    const ev = createMessageEvent('/remind buy milk at 5pm', src)
    expect(getCommandArgs(ev)).toBe('buy milk at 5pm')
  })

  test('getCommandArgs for command without args', () => {
    const ev = createMessageEvent('/help', src)
    expect(getCommandArgs(ev)).toBe('')
  })
})

// ── PlatformConfig ───────────────────────────────────────────────────────────

describe('defaultPlatformConfig', () => {
  test('creates config with defaults', () => {
    const config = defaultPlatformConfig()
    expect(config.enabled).toBe(false)
    expect(config.replyToMode).toBe('first')
    expect(config.extra).toEqual({})
  })

  test('applies overrides', () => {
    const config = defaultPlatformConfig({ enabled: true, token: 'abc' })
    expect(config.enabled).toBe(true)
    expect(config.token).toBe('abc')
  })
})

describe('DEFAULT_RESET_POLICY', () => {
  test('has expected defaults', () => {
    expect(DEFAULT_RESET_POLICY.mode).toBe('both')
    expect(DEFAULT_RESET_POLICY.atHour).toBe(4)
    expect(DEFAULT_RESET_POLICY.idleMinutes).toBe(1440)
    expect(DEFAULT_RESET_POLICY.notify).toBe(true)
  })
})

// ── isRetryableError ─────────────────────────────────────────────────────────

describe('isRetryableError', () => {
  test('retryable patterns', () => {
    expect(isRetryableError(new Error('ConnectionError: timeout'))).toBe(true)
    expect(isRetryableError(new Error('network failure'))).toBe(true)
    expect(isRetryableError(new Error('broken pipe'))).toBe(true)
  })

  test('non-retryable errors', () => {
    expect(isRetryableError(new Error('auth failed'))).toBe(false)
    expect(isRetryableError(new Error('invalid request'))).toBe(false)
  })

  test('handles string errors', () => {
    expect(isRetryableError('ConnectionReset')).toBe(true)
    expect(isRetryableError('bad input')).toBe(false)
  })
})

// ── Delivery Routing ─────────────────────────────────────────────────────────

describe('parseDeliveryTarget', () => {
  test('origin with context', () => {
    const src: SessionSource = { platform: Platform.TELEGRAM, chatId: '123', chatType: 'dm' }
    const target = parseDeliveryTarget('origin', src)
    expect(target.platform).toBe(Platform.TELEGRAM)
    expect(target.chatId).toBe('123')
    expect(target.isOrigin).toBe(true)
  })

  test('origin without context defaults to local', () => {
    const target = parseDeliveryTarget('origin')
    expect(target.platform).toBe(Platform.LOCAL)
    expect(target.isOrigin).toBe(true)
  })

  test('local', () => {
    const target = parseDeliveryTarget('local')
    expect(target.platform).toBe(Platform.LOCAL)
    expect(target.isOrigin).toBe(false)
  })

  test('platform:chatId', () => {
    const target = parseDeliveryTarget('telegram:123456')
    expect(target.platform).toBe('telegram')
    expect(target.chatId).toBe('123456')
    expect(target.isExplicit).toBe(true)
  })

  test('platform:chatId:threadId', () => {
    const target = parseDeliveryTarget('slack:ch1:ts1')
    expect(target.platform).toBe('slack')
    expect(target.chatId).toBe('ch1')
    expect(target.threadId).toBe('ts1')
  })

  test('just platform name', () => {
    const target = parseDeliveryTarget('discord')
    expect(target.platform).toBe('discord')
    expect(target.isExplicit).toBe(false)
  })

  test('unknown target defaults to local', () => {
    const target = parseDeliveryTarget('unknownplatform')
    expect(target.platform).toBe(Platform.LOCAL)
  })
})

// ── WebhookAdapter ───────────────────────────────────────────────────────────

describe('WebhookAdapter', () => {
  test('connects immediately', async () => {
    const adapter = new WebhookAdapter(defaultPlatformConfig())
    const ok = await adapter.connect()
    expect(ok).toBe(true)
    expect(adapter.isConnected).toBe(true)
    await adapter.disconnect()
    expect(adapter.isConnected).toBe(false)
  })

  test('handles incoming message', () => {
    const adapter = new WebhookAdapter(defaultPlatformConfig())
    const received: MsgEvent[] = []
    adapter.setMessageHandler(async (ev) => { received.push(ev); return null })

    adapter.handleIncoming({
      chatId: 'chat1',
      text: 'Hello from webhook',
      userId: 'user1',
      callbackUrl: 'http://example.com/callback',
    })

    expect(received).toHaveLength(1)
    expect(received[0].text).toBe('Hello from webhook')
    expect(received[0].source.platform).toBe(Platform.WEBHOOK)
    expect(received[0].source.chatId).toBe('chat1')
  })

  test('send fails without callback URL', async () => {
    const adapter = new WebhookAdapter(defaultPlatformConfig())
    await adapter.connect()
    const result = await adapter.send('unknown-chat', 'Hello')
    expect(result.success).toBe(false)
    expect(result.retryable).toBe(false)
  })
})

// ── HomeAssistantAdapter ─────────────────────────────────────────────────────

describe('HomeAssistantAdapter', () => {
  test('fails connect without credentials', async () => {
    const adapter = new HomeAssistantAdapter(defaultPlatformConfig())
    const ok = await adapter.connect()
    expect(ok).toBe(false)
    expect(adapter.hasFatalError).toBe(true)
    expect(adapter.fatalErrorCode).toBe('HA_NO_CREDENTIALS')
  })

  test('connects with credentials', async () => {
    const adapter = new HomeAssistantAdapter(defaultPlatformConfig({
      extra: { url: 'http://ha.local:8123', token: 'test-token' },
    }))
    const ok = await adapter.connect()
    expect(ok).toBe(true)
    expect(adapter.isConnected).toBe(true)
    await adapter.disconnect()
  })

  test('handles conversation event', () => {
    const adapter = new HomeAssistantAdapter(defaultPlatformConfig({
      extra: { url: 'http://ha.local:8123', token: 'test-token' },
    }))
    const received: MsgEvent[] = []
    adapter.setMessageHandler(async (ev) => { received.push(ev); return null })

    adapter.handleConversation({
      text: 'Turn on the lights',
      conversationId: 'conv1',
      userId: 'user1',
    })

    expect(received).toHaveLength(1)
    expect(received[0].text).toBe('Turn on the lights')
    expect(received[0].source.platform).toBe(Platform.HOMEASSISTANT)
  })
})

// ── FeishuAdapter ────────────────────────────────────────────────────────────

describe('FeishuAdapter', () => {
  test('fails connect without credentials', async () => {
    const adapter = new FeishuAdapter(defaultPlatformConfig())
    const ok = await adapter.connect()
    expect(ok).toBe(false)
    expect(adapter.hasFatalError).toBe(true)
    expect(adapter.fatalErrorCode).toBe('FEISHU_NO_CREDENTIALS')
  })

  test('handles event callback', () => {
    const adapter = new FeishuAdapter(defaultPlatformConfig({
      extra: { app_id: 'test', app_secret: 'test' },
    }))
    const received: MsgEvent[] = []
    adapter.setMessageHandler(async (ev) => { received.push(ev); return null })

    adapter.handleEvent({
      sender: { sender_id: { user_id: 'u1' }, sender_type: 'user' },
      message: {
        message_id: 'msg1',
        chat_id: 'chat1',
        chat_type: 'p2p',
        content: JSON.stringify({ text: 'Hello from Feishu' }),
        message_type: 'text',
      },
    })

    expect(received).toHaveLength(1)
    expect(received[0].text).toBe('Hello from Feishu')
    expect(received[0].source.platform).toBe(Platform.FEISHU)
    expect(received[0].messageId).toBe('msg1')
  })
})

// ── GatewayRunner ────────────────────────────────────────────────────────────

describe('GatewayRunner', () => {
  test('starts and stops with webhook adapter', async () => {
    const platforms = new Map<Platform, ReturnType<typeof defaultPlatformConfig>>()
    platforms.set(Platform.WEBHOOK, defaultPlatformConfig({ enabled: true }))

    const runner = new GatewayRunner({
      dataDir: '/tmp/qubit-test-gateway',
      platforms,
      messageHandler: async () => null,
    })

    const results = await runner.start()
    expect(results).toHaveLength(1)
    expect(results[0].platform).toBe(Platform.WEBHOOK)
    expect(results[0].connected).toBe(true)
    expect(runner.connectedCount).toBe(1)
    expect(runner.adapterCount).toBe(1)

    await runner.stop()
    expect(runner.connectedCount).toBe(0)
  })

  test('reports status for all adapters', async () => {
    const platforms = new Map<Platform, ReturnType<typeof defaultPlatformConfig>>()
    platforms.set(Platform.WEBHOOK, defaultPlatformConfig({ enabled: true }))
    platforms.set(Platform.HOMEASSISTANT, defaultPlatformConfig({ enabled: true })) // Will fail — no credentials

    const runner = new GatewayRunner({
      dataDir: '/tmp/qubit-test-gateway',
      platforms,
      messageHandler: async () => null,
    })

    const results = await runner.start()
    expect(results).toHaveLength(2)

    const webhook = results.find((r) => r.platform === Platform.WEBHOOK)
    expect(webhook?.connected).toBe(true)

    const ha = results.find((r) => r.platform === Platform.HOMEASSISTANT)
    expect(ha?.connected).toBe(false)

    const status = runner.status()
    expect(status).toHaveLength(2)

    await runner.stop()
  })

  test('skips disabled platforms', async () => {
    const platforms = new Map<Platform, ReturnType<typeof defaultPlatformConfig>>()
    platforms.set(Platform.DINGTALK, defaultPlatformConfig({ enabled: false }))

    const runner = new GatewayRunner({
      dataDir: '/tmp/qubit-test-gateway',
      platforms,
      messageHandler: async () => null,
    })

    const results = await runner.start()
    expect(results).toHaveLength(0)
    expect(runner.adapterCount).toBe(0)

    await runner.stop()
  })
})
