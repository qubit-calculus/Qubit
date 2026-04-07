import { describe, test, expect } from 'bun:test'
import {
  selectAsset,
  findChecksumAsset,
  getReleasesUrl,
  getLatestReleaseUrl,
  getTagReleaseUrl,
  type ReleaseAsset,
} from './updater'

describe('URL builders', () => {
  test('getReleasesUrl', () => {
    expect(getReleasesUrl('qubit-calculus', 'Qubit')).toBe(
      'https://api.github.com/repos/qubit-calculus/Qubit/releases',
    )
  })

  test('getLatestReleaseUrl', () => {
    expect(getLatestReleaseUrl('qubit-calculus', 'Qubit')).toBe(
      'https://api.github.com/repos/qubit-calculus/Qubit/releases/latest',
    )
  })

  test('getTagReleaseUrl', () => {
    expect(getTagReleaseUrl('qubit-calculus', 'Qubit', 'v1.0.0')).toBe(
      'https://api.github.com/repos/qubit-calculus/Qubit/releases/tags/v1.0.0',
    )
  })
})

describe('selectAsset', () => {
  const assets: ReleaseAsset[] = [
    { name: 'qubit-linux-amd64.tar.gz', browserDownloadUrl: 'https://x/a', size: 100 },
    { name: 'qubit-darwin-arm64.tar.gz', browserDownloadUrl: 'https://x/b', size: 100 },
    { name: 'qubit-windows-amd64.zip', browserDownloadUrl: 'https://x/c', size: 100 },
    { name: 'SHA256SUMS', browserDownloadUrl: 'https://x/d', size: 50 },
  ]

  test('selects linux amd64', () => {
    const result = selectAsset(assets, 'linux', 'x64')
    expect(result?.name).toBe('qubit-linux-amd64.tar.gz')
  })

  test('selects darwin arm64', () => {
    const result = selectAsset(assets, 'darwin', 'arm64')
    expect(result?.name).toBe('qubit-darwin-arm64.tar.gz')
  })

  test('selects windows zip', () => {
    const result = selectAsset(assets, 'win32', 'x64')
    expect(result?.name).toBe('qubit-windows-amd64.zip')
  })

  test('returns null for unknown platform', () => {
    const result = selectAsset(assets, 'freebsd', 'x64')
    expect(result).toBeNull()
  })

  test('skips checksum assets', () => {
    const result = selectAsset(
      [{ name: 'SHA256SUMS', browserDownloadUrl: 'https://x/d', size: 50 }],
      'linux',
      'x64',
    )
    expect(result).toBeNull()
  })
})

describe('findChecksumAsset', () => {
  test('finds SHA256SUMS', () => {
    const assets: ReleaseAsset[] = [
      { name: 'qubit-linux-amd64.tar.gz', browserDownloadUrl: 'https://x/a', size: 100 },
      { name: 'SHA256SUMS', browserDownloadUrl: 'https://x/d', size: 50 },
    ]
    const result = findChecksumAsset(assets)
    expect(result?.name).toBe('SHA256SUMS')
  })

  test('returns null when no checksum', () => {
    const assets: ReleaseAsset[] = [
      { name: 'qubit-linux-amd64.tar.gz', browserDownloadUrl: 'https://x/a', size: 100 },
    ]
    expect(findChecksumAsset(assets)).toBeNull()
  })
})
