/**
 * Self-updater — ported from picoclaw/pkg/updater/
 *
 * Checks GitHub releases, downloads + verifies SHA256, extracts and applies update.
 */

import { createHash } from 'node:crypto'
import { mkdir, readdir, rename, chmod } from 'node:fs/promises'
import { join, basename } from 'node:path'
import { tmpdir, platform, arch } from 'node:os'

// ── Types ────────────────────────────────────────────────────────────────────

export interface ReleaseAsset {
  name: string
  browserDownloadUrl: string
  size: number
}

export interface Release {
  tagName: string
  name: string
  prerelease: boolean
  assets: ReleaseAsset[]
}

export interface UpdateResult {
  version: string
  applied: boolean
  backupPath?: string
  error?: string
}

// ── Constants ────────────────────────────────────────────────────────────────

const HTTP_TIMEOUT_MS = 120_000
const CHECKSUM_ASSET_PATTERNS = ['sha256sum', 'checksums', '.sha256']
const ARCH_ALIASES: Record<string, string[]> = {
  x64: ['amd64', 'x86_64', 'x64'],
  arm64: ['arm64', 'aarch64'],
  ia32: ['386', 'i386', 'x86'],
}

// ── Release API ──────────────────────────────────────────────────────────────

export function getReleasesUrl(
  owner: string,
  repo: string,
): string {
  return `https://api.github.com/repos/${owner}/${repo}/releases`
}

export function getLatestReleaseUrl(
  owner: string,
  repo: string,
): string {
  return `https://api.github.com/repos/${owner}/${repo}/releases/latest`
}

export function getTagReleaseUrl(
  owner: string,
  repo: string,
  tag: string,
): string {
  return `https://api.github.com/repos/${owner}/${repo}/releases/tags/${tag}`
}

/**
 * Fetch a release from GitHub API.
 */
export async function fetchRelease(url: string): Promise<Release> {
  const res = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
  })
  if (!res.ok) {
    throw new Error(`GitHub API error: ${res.status} ${res.statusText}`)
  }

  const data = (await res.json()) as Record<string, unknown>
  return parseRelease(data)
}

function parseRelease(data: Record<string, unknown>): Release {
  const assets = (data.assets as Array<Record<string, unknown>>) ?? []
  return {
    tagName: data.tag_name as string,
    name: (data.name as string) ?? '',
    prerelease: (data.prerelease as boolean) ?? false,
    assets: assets.map((a) => ({
      name: a.name as string,
      browserDownloadUrl: a.browser_download_url as string,
      size: (a.size as number) ?? 0,
    })),
  }
}

// ── Asset Selection ──────────────────────────────────────────────────────────

/**
 * Find the best asset for the current platform.
 */
export function selectAsset(
  assets: ReleaseAsset[],
  currentPlatform = platform(),
  currentArch = arch(),
): ReleaseAsset | null {
  const platformAliases = getPlatformAliases(currentPlatform)
  const archAliases = ARCH_ALIASES[currentArch] ?? [currentArch]

  // Filter to matching platform + arch
  const candidates = assets.filter((a) => {
    const name = a.name.toLowerCase()
    // Skip checksum files
    if (CHECKSUM_ASSET_PATTERNS.some((p) => name.includes(p))) return false
    const matchesPlatform = platformAliases.some((p) => name.includes(p))
    const matchesArch = archAliases.some((ar) => name.includes(ar))
    return matchesPlatform && matchesArch
  })

  if (candidates.length === 0) return null

  // Prefer by format
  const preferredExtensions =
    currentPlatform === 'win32'
      ? ['.zip', '.tar.gz', '.tar']
      : ['.tar.gz', '.tar', '.zip']

  for (const ext of preferredExtensions) {
    const match = candidates.find((c) => c.name.toLowerCase().endsWith(ext))
    if (match) return match
  }

  return candidates[0]
}

function getPlatformAliases(p: string): string[] {
  switch (p) {
    case 'darwin': return ['darwin', 'macos', 'osx']
    case 'linux': return ['linux']
    case 'win32': return ['windows', 'win']
    default: return [p]
  }
}

/**
 * Find the checksum asset (sha256sums file) in the release.
 */
export function findChecksumAsset(assets: ReleaseAsset[]): ReleaseAsset | null {
  for (const a of assets) {
    const name = a.name.toLowerCase()
    if (CHECKSUM_ASSET_PATTERNS.some((p) => name.includes(p))) {
      return a
    }
  }
  return null
}

// ── Download & Verify ────────────────────────────────────────────────────────

/**
 * Download an asset and verify its SHA256 checksum.
 */
export async function downloadAndVerify(
  asset: ReleaseAsset,
  checksumAsset: ReleaseAsset | null,
  destDir: string,
): Promise<string> {
  const destPath = join(destDir, asset.name)

  // Download the asset
  const res = await fetch(asset.browserDownloadUrl, {
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
  })
  if (!res.ok) {
    throw new Error(`Download failed: ${res.status}`)
  }

  const data = new Uint8Array(await res.arrayBuffer())

  // Compute SHA256 while we have the bytes
  const actualHash = createHash('sha256').update(data).digest('hex')

  // Verify if checksum available
  if (checksumAsset) {
    const expectedHash = await fetchExpectedHash(
      checksumAsset.browserDownloadUrl,
      asset.name,
    )
    if (expectedHash && actualHash !== expectedHash) {
      throw new Error(
        `SHA256 mismatch: expected ${expectedHash}, got ${actualHash}`,
      )
    }
  }

  await Bun.write(destPath, data)
  return destPath
}

async function fetchExpectedHash(
  checksumUrl: string,
  assetName: string,
): Promise<string | null> {
  const res = await fetch(checksumUrl, {
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
  })
  if (!res.ok) return null

  const text = await res.text()
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    // Format: "hash  filename" or "hash *filename"
    const parts = trimmed.split(/\s+/)
    if (parts.length >= 2 && parts[1].replace('*', '') === assetName) {
      return parts[0].toLowerCase()
    }
  }
  return null
}

// ── Extract ──────────────────────────────────────────────────────────────────

/**
 * Extract an archive (tar.gz or zip) to a directory.
 * Returns path to extracted directory.
 */
export async function extractArchive(
  archivePath: string,
  destDir: string,
): Promise<string> {
  const name = basename(archivePath).toLowerCase()

  if (name.endsWith('.tar.gz') || name.endsWith('.tgz')) {
    const proc = Bun.spawn(['tar', 'xzf', archivePath, '-C', destDir], {
      stdout: 'pipe',
      stderr: 'pipe',
    })
    const exitCode = await proc.exited
    if (exitCode !== 0) {
      const stderr = await new Response(proc.stderr).text()
      throw new Error(`tar extraction failed: ${stderr}`)
    }
  } else if (name.endsWith('.zip')) {
    const proc = Bun.spawn(['unzip', '-o', archivePath, '-d', destDir], {
      stdout: 'pipe',
      stderr: 'pipe',
    })
    const exitCode = await proc.exited
    if (exitCode !== 0) {
      const stderr = await new Response(proc.stderr).text()
      throw new Error(`unzip extraction failed: ${stderr}`)
    }
  } else if (name.endsWith('.tar')) {
    const proc = Bun.spawn(['tar', 'xf', archivePath, '-C', destDir], {
      stdout: 'pipe',
      stderr: 'pipe',
    })
    const exitCode = await proc.exited
    if (exitCode !== 0) {
      const stderr = await new Response(proc.stderr).text()
      throw new Error(`tar extraction failed: ${stderr}`)
    }
  } else {
    throw new Error(`Unsupported archive format: ${name}`)
  }

  return destDir
}

/**
 * Find the binary in an extracted directory that matches the program name.
 */
export async function findBinary(
  dir: string,
  programName: string,
): Promise<string | null> {
  const entries = await readdir(dir, { recursive: true })
  for (const entry of entries) {
    const name = basename(entry)
    if (name === programName || name === `${programName}.exe`) {
      return join(dir, entry)
    }
  }
  return null
}

// ── Apply Update ─────────────────────────────────────────────────────────────

/**
 * Apply an update by replacing the current executable.
 */
export async function applyUpdate(
  newBinaryPath: string,
  currentExePath: string,
): Promise<string> {
  const backupPath = `${currentExePath}.old`

  // Set executable bit on Unix
  if (platform() !== 'win32') {
    await chmod(newBinaryPath, 0o755)
  }

  // Backup current
  await rename(currentExePath, backupPath)

  // Move new binary into place
  await rename(newBinaryPath, currentExePath)

  return backupPath
}

// ── High-Level API ───────────────────────────────────────────────────────────

/**
 * Check for and apply self-update from GitHub releases.
 */
export async function updateSelf(
  owner: string,
  repo: string,
  programName: string,
  currentExePath: string,
): Promise<UpdateResult> {
  try {
    const url = getLatestReleaseUrl(owner, repo)
    const release = await fetchRelease(url)

    const asset = selectAsset(release.assets)
    if (!asset) {
      return { version: release.tagName, applied: false, error: 'No matching asset' }
    }

    const checksumAsset = findChecksumAsset(release.assets)
    const tempDir = join(tmpdir(), `qubit-update-${Date.now()}`)
    await mkdir(tempDir, { recursive: true })

    const archivePath = await downloadAndVerify(asset, checksumAsset, tempDir)
    await extractArchive(archivePath, tempDir)

    const binary = await findBinary(tempDir, programName)
    if (!binary) {
      return { version: release.tagName, applied: false, error: 'Binary not found in archive' }
    }

    const backupPath = await applyUpdate(binary, currentExePath)
    return { version: release.tagName, applied: true, backupPath }
  } catch (err) {
    return {
      version: 'unknown',
      applied: false,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}
