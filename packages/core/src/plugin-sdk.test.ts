import { describe, test, expect } from 'bun:test'
import {
  definePluginEntry,
  defineChannelPluginEntry,
  emptyPluginConfigSchema,
} from './plugin-sdk'

describe('definePluginEntry', () => {
  test('creates entry with id, name, description', () => {
    const entry = definePluginEntry({
      id: 'test-plugin',
      name: 'Test Plugin',
      description: 'A test plugin',
      register: () => {},
    })

    expect(entry.id).toBe('test-plugin')
    expect(entry.name).toBe('Test Plugin')
    expect(entry.description).toBe('A test plugin')
    expect(typeof entry.register).toBe('function')
  })

  test('uses empty config schema by default', () => {
    const entry = definePluginEntry({
      id: 'x',
      name: 'X',
      description: 'X',
      register: () => {},
    })

    expect(entry.configSchema).toBeDefined()
  })

  test('supports lazy config schema', () => {
    let called = false
    const entry = definePluginEntry({
      id: 'lazy',
      name: 'Lazy',
      description: 'Lazy config',
      configSchema: () => {
        called = true
        return emptyPluginConfigSchema
      },
      register: () => {},
    })

    expect(called).toBe(false)
    // Access triggers lazy evaluation
    const _schema = entry.configSchema
    expect(called).toBe(true)
  })

  test('preserves kind', () => {
    const entry = definePluginEntry({
      id: 'mem',
      name: 'Memory',
      description: 'Memory plugin',
      kind: 'memory',
      register: () => {},
    })

    expect(entry.kind).toBe('memory')
  })

  test('register receives api and can call it', () => {
    const calls: string[] = []
    const entry = definePluginEntry({
      id: 'reg',
      name: 'R',
      description: 'R',
      register: (api) => {
        calls.push('registered')
      },
    })

    entry.register({} as any)
    expect(calls).toEqual(['registered'])
  })
})

describe('defineChannelPluginEntry', () => {
  test('creates channel entry with plugin', () => {
    const plugin = { id: 'telegram', label: 'Telegram' }
    const entry = defineChannelPluginEntry({
      id: 'telegram',
      name: 'Telegram',
      description: 'Telegram channel',
      plugin,
    })

    expect(entry.id).toBe('telegram')
    expect(entry.channelPlugin.id).toBe('telegram')
    expect(entry.channelPlugin.label).toBe('Telegram')
  })

  test('supports setRuntime callback', () => {
    let runtimeSet = false
    const entry = defineChannelPluginEntry({
      id: 'slack',
      name: 'Slack',
      description: 'Slack',
      plugin: { id: 'slack', label: 'Slack' },
      setRuntime: () => { runtimeSet = true },
    })

    entry.setRuntime?.({})
    expect(runtimeSet).toBe(true)
  })
})
