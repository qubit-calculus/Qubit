import { describe, test, expect } from 'bun:test'
import { ExtensionRegistry } from './plugin-loader'
import { join } from 'node:path'

const EXTENSIONS_DIR = join(import.meta.dir, '../../../extensions')

describe('ExtensionRegistry', () => {
  test('discovers extensions from directory', async () => {
    const registry = new ExtensionRegistry({
      extensionDirs: [],
      logger: silentLogger,
    })

    const count = await registry.discover(EXTENSIONS_DIR)
    expect(count).toBeGreaterThan(80) // We generated 93
  })

  test('lists all discovered extensions', async () => {
    const registry = new ExtensionRegistry({
      extensionDirs: [],
      logger: silentLogger,
    })
    await registry.discover(EXTENSIONS_DIR)

    const all = registry.list()
    expect(all.length).toBeGreaterThan(80)
    expect(all.every((e) => e.status === 'discovered')).toBe(true)
  })

  test('gets extension by id', async () => {
    const registry = new ExtensionRegistry({
      extensionDirs: [],
      logger: silentLogger,
    })
    await registry.discover(EXTENSIONS_DIR)

    const anthropic = registry.get('anthropic')
    expect(anthropic).toBeDefined()
    expect(anthropic!.manifest.id).toBe('anthropic')
    expect(anthropic!.manifest.providers).toContain('anthropic')
  })

  test('lists providers across all extensions', async () => {
    const registry = new ExtensionRegistry({
      extensionDirs: [],
      logger: silentLogger,
    })
    await registry.discover(EXTENSIONS_DIR)

    const providers = registry.listProviders()
    expect(providers).toContain('anthropic')
    expect(providers).toContain('openai')
    expect(providers).toContain('google')
    expect(providers.length).toBeGreaterThan(30)
  })

  test('lists channels across all extensions', async () => {
    const registry = new ExtensionRegistry({
      extensionDirs: [],
      logger: silentLogger,
    })
    await registry.discover(EXTENSIONS_DIR)

    const channels = registry.listChannels()
    expect(channels).toContain('telegram')
    expect(channels).toContain('slack')
    expect(channels).toContain('discord')
    expect(channels).toContain('whatsapp')
    expect(channels.length).toBeGreaterThan(15)
  })

  test('registerInline adds extension without disk', () => {
    const registry = new ExtensionRegistry({
      extensionDirs: [],
      logger: silentLogger,
    })

    registry.registerInline(
      {
        id: 'inline-test',
        name: 'Inline',
        description: 'Test',
        configSchema: {} as any,
        register: () => {},
      },
      { id: 'inline-test', providers: ['inline'] },
    )

    const ext = registry.get('inline-test')
    expect(ext).toBeDefined()
    expect(ext!.status).toBe('loaded')
  })

  test('listByKind filters correctly', async () => {
    const registry = new ExtensionRegistry({
      extensionDirs: [],
      logger: silentLogger,
    })
    await registry.discover(EXTENSIONS_DIR)

    const channelExts = registry.listByKind('channel')
    expect(channelExts.length).toBeGreaterThan(15)
    expect(channelExts.every((e) => e.manifest.channels?.length)).toBe(true)

    const providerExts = registry.listByKind('provider')
    expect(providerExts.length).toBeGreaterThan(30)
  })
})

const silentLogger = {
  info: () => {},
  warn: () => {},
  error: () => {},
  debug: () => {},
}
