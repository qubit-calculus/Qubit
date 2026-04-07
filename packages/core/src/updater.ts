import { createHash } from 'node:crypto'
import { writeFile, chmod, rename } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// ─── Updater ──────────────────────────────────────────────────────────────────
// CLI self-update mechanism. Checks GitHub Releases API for latest version.
// Respects --disable-ota flag and QUBIT_DISABLE_OTA=1 env var.
// Reference: hermes-agent/packaging/homebrew/hermes-agent.rb — HERMES_MANAGED=homebrew
// Reference: qubit/appcast.xml — Sparkle RSS for version manifest

const REPO = 'qubit-ai/qubit'
const RELEASES_URL = `https://api.github.com/repos/${REPO}/releases/latest`

export interface UpdateInfo {
  available: boolean
  currentVersion: string
  latestVersion: string
  downloadUrl: string
  checksumUrl: string
}

/**
 * Check if auto-updates are disabled via flag or env var.
 */
export function isOtaDisabled(): boolean {
  return (
    process.env['QUBIT_DISABLE_OTA'] === '1' ||
    process.env['QUBIT_MANAGED'] === 'homebrew' ||
    process.argv.includes('--disable-ota')
  )
}

/**
 * Detect current platform target string.
 */
function detectTarget(): string {
  const os = process.platform === 'darwin' ? 'darwin' : 'linux'
  const arch = process.arch === 'arm64' ? 'arm64' : 'x64'
  return `${os}-${arch}`
}

/**
 * Check GitHub Releases for a newer version.
 */
export async function checkForUpdate(currentVersion: string): Promise<UpdateInfo> {
  const info: UpdateInfo = {
    available: false,
    currentVersion,
    latestVersion: currentVersion,
    downloadUrl: '',
    checksumUrl: '',
  }

  if (isOtaDisabled()) return info

  try {
    const resp = await fetch(RELEASES_URL, {
      headers: { 'User-Agent': `qubit/${currentVersion}` },
      signal: AbortSignal.timeout(5_000),
    })

    if (!resp.ok) return info

    const release = await resp.json() as { tag_name: string; assets: Array<{ name: string; browser_download_url: string }> }
    const latestVersion = release.tag_name.replace(/^v/, '')

    if (latestVersion === currentVersion) return info

    const target = detectTarget()
    const binaryAsset = release.assets.find((a) => a.name.includes(target) && !a.name.endsWith('.sha256'))
    const checksumAsset = release.assets.find((a) => a.name.includes(target) && a.name.endsWith('.sha256'))

    if (!binaryAsset) return info

    info.available = true
    info.latestVersion = latestVersion
    info.downloadUrl = binaryAsset.browser_download_url
    info.checksumUrl = checksumAsset?.browser_download_url ?? ''

    return info
  } catch {
    // Network errors are silent — update checks are best-effort
    return info
  }
}

/**
 * Download and replace the running binary with a new version.
 */
export async function performUpdate(info: UpdateInfo): Promise<void> {
  if (!info.available || !info.downloadUrl) {
    throw new Error('No update available')
  }

  const tmpPath = join(tmpdir(), `qubit-update-${info.latestVersion}`)

  // Download new binary
  const resp = await fetch(info.downloadUrl)
  if (!resp.ok) throw new Error(`Download failed: ${resp.status}`)

  const buffer = Buffer.from(await resp.arrayBuffer())

  // Verify checksum if available
  if (info.checksumUrl) {
    const checksumResp = await fetch(info.checksumUrl)
    if (checksumResp.ok) {
      const expectedHash = (await checksumResp.text()).trim().split(' ')[0]
      const actualHash = createHash('sha256').update(buffer).digest('hex')
      if (actualHash !== expectedHash) {
        throw new Error(`Checksum mismatch: expected ${expectedHash}, got ${actualHash}`)
      }
    }
  }

  // Write to temp, then atomic rename into place
  await writeFile(tmpPath, buffer)
  await chmod(tmpPath, 0o755)

  const execPath = process.execPath
  await rename(tmpPath, execPath)

  console.log(`Updated Qubit to v${info.latestVersion}`)
}
