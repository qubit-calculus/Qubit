import { describe, test, expect } from 'bun:test'
import { parseManifest, validateManifest, type ExtensionManifest } from './plugin-manifest'

describe('parseManifest', () => {
  test('parses valid manifest', () => {
    const json = JSON.stringify({
      id: 'anthropic',
      providers: ['anthropic'],
      enabledByDefault: true,
    })
    const manifest = parseManifest(json)
    expect(manifest).not.toBeNull()
    expect(manifest!.id).toBe('anthropic')
    expect(manifest!.providers).toEqual(['anthropic'])
    expect(manifest!.enabledByDefault).toBe(true)
  })

  test('returns null for invalid JSON', () => {
    expect(parseManifest('not json')).toBeNull()
  })

  test('returns null for missing id', () => {
    expect(parseManifest('{}')).toBeNull()
  })

  test('parses manifest with auth config', () => {
    const json = JSON.stringify({
      id: 'openai',
      providers: ['openai'],
      providerAuthEnvVars: { openai: ['OPENAI_API_KEY'] },
      modelSupport: { modelPrefixes: ['gpt-', 'o1-'] },
    })
    const manifest = parseManifest(json)
    expect(manifest!.providerAuthEnvVars?.openai).toEqual(['OPENAI_API_KEY'])
    expect(manifest!.modelSupport?.modelPrefixes).toContain('gpt-')
  })

  test('parses channel manifest', () => {
    const json = JSON.stringify({
      id: 'telegram',
      channels: ['telegram'],
    })
    const manifest = parseManifest(json)
    expect(manifest!.channels).toEqual(['telegram'])
  })
})

describe('validateManifest', () => {
  test('valid manifest passes', () => {
    const result = validateManifest({ id: 'test' })
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  test('missing id fails', () => {
    const result = validateManifest({ id: '' })
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Missing required field: id')
  })

  test('non-array providers fails', () => {
    const result = validateManifest({
      id: 'test',
      providers: 'wrong' as any,
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('providers must be an array')
  })
})
