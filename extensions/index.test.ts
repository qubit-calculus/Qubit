import { describe, test, expect } from 'bun:test'
import { loadAllManifests, getExtensionCatalog } from './index'

describe('extensions barrel', () => {
  test('loadAllManifests returns all 93 extensions', () => {
    const manifests = loadAllManifests()
    expect(manifests.length).toBeGreaterThanOrEqual(90)
    expect(manifests.every((m) => m.id)).toBe(true)
  })

  test('getExtensionCatalog returns grouped counts', () => {
    const catalog = getExtensionCatalog()
    expect(catalog.total).toBeGreaterThanOrEqual(90)
    expect(catalog.providers.length).toBeGreaterThan(30)
    expect(catalog.channels.length).toBeGreaterThan(15)
    expect(catalog.search.length).toBeGreaterThanOrEqual(4)
  })

  test('catalog contains key providers', () => {
    const catalog = getExtensionCatalog()
    expect(catalog.providers).toContain('anthropic')
    expect(catalog.providers).toContain('openai')
    expect(catalog.providers).toContain('google')
    expect(catalog.providers).toContain('ollama')
  })

  test('catalog contains key channels', () => {
    const catalog = getExtensionCatalog()
    expect(catalog.channels).toContain('telegram')
    expect(catalog.channels).toContain('slack')
    expect(catalog.channels).toContain('discord')
    expect(catalog.channels).toContain('whatsapp')
    expect(catalog.channels).toContain('signal')
  })
})
