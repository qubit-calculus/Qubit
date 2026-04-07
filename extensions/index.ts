/**
 * Extensions barrel — re-exports all extension manifests for programmatic access.
 * Generated alongside extension stubs.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { ExtensionManifest } from '@qubit/core/plugin-manifest'

const EXT_ROOT = join(import.meta.dir)

/**
 * Load all extension manifests from the extensions/ directory.
 */
export function loadAllManifests(): ExtensionManifest[] {
  const manifests: ExtensionManifest[] = []
  try {
    const entries = readdirSync(EXT_ROOT)
    for (const name of entries) {
      const dir = join(EXT_ROOT, name)
      if (!statSync(dir).isDirectory()) continue

      for (const mf of ['qubit.plugin.json', 'openclaw.plugin.json']) {
        try {
          const raw = readFileSync(join(dir, mf), 'utf-8')
          const manifest = JSON.parse(raw) as ExtensionManifest
          if (manifest.id) {
            manifests.push(manifest)
            break
          }
        } catch {
          continue
        }
      }
    }
  } catch {
    // extensions dir may not exist
  }
  return manifests
}

/**
 * Get extension IDs grouped by kind.
 */
export function getExtensionCatalog(): {
  providers: string[]
  channels: string[]
  search: string[]
  media: string[]
  memory: string[]
  infra: string[]
  total: number
} {
  const manifests = loadAllManifests()
  return {
    providers: manifests.flatMap((m) => m.providers ?? []),
    channels: manifests.flatMap((m) => m.channels ?? []),
    search: manifests
      .filter((m) => m.contracts?.webSearchProviders?.length)
      .map((m) => m.id),
    media: manifests
      .filter((m) => m.contracts?.mediaUnderstandingProviders?.length)
      .map((m) => m.id),
    memory: manifests.filter((m) => m.kind === 'memory').map((m) => m.id),
    infra: manifests.filter((m) => m.kind === 'infra').map((m) => m.id),
    total: manifests.length,
  }
}
