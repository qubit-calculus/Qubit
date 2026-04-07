/**
 * Extension registry + loader — discovers, loads, and activates plugins.
 * Ported from openclaw/src/plugins/loader.ts + discovery.ts + registry.ts
 */

import { readdir, readFile, stat } from 'node:fs/promises'
import { join, basename } from 'node:path'
import type {
  DefinedPluginEntry,
  DefinedChannelPluginEntry,
  PluginApi,
  PluginLogger,
} from './plugin-sdk.js'
import { type ExtensionManifest, parseManifest } from './plugin-manifest.js'

// ── Types ────────────────────────────────────────────────────────────────────

export interface LoadedExtension {
  id: string
  dir: string
  manifest: ExtensionManifest
  entry?: DefinedPluginEntry | DefinedChannelPluginEntry
  status: 'discovered' | 'loaded' | 'activated' | 'error'
  error?: string
}

export interface ExtensionRegistryOptions {
  /** Directories to scan for extensions */
  extensionDirs: string[]
  /** Logger */
  logger?: PluginLogger
}

// ── Registry ─────────────────────────────────────────────────────────────────

export class ExtensionRegistry {
  private extensions = new Map<string, LoadedExtension>()
  private logger: PluginLogger

  constructor(opts: ExtensionRegistryOptions) {
    this.logger = opts.logger ?? consoleLogger
    void this.scanDirs(opts.extensionDirs)
  }

  /** Get an extension by ID */
  get(id: string): LoadedExtension | undefined {
    return this.extensions.get(id)
  }

  /** List all discovered extensions */
  list(): LoadedExtension[] {
    return [...this.extensions.values()]
  }

  /** List extensions by kind */
  listByKind(kind: string): LoadedExtension[] {
    return this.list().filter(
      (ext) => ext.manifest.kind === kind ||
        (kind === 'provider' && ext.manifest.providers?.length) ||
        (kind === 'channel' && ext.manifest.channels?.length),
    )
  }

  /** List provider IDs across all extensions */
  listProviders(): string[] {
    return this.list().flatMap((ext) => ext.manifest.providers ?? [])
  }

  /** List channel IDs across all extensions */
  listChannels(): string[] {
    return this.list().flatMap((ext) => ext.manifest.channels ?? [])
  }

  /** Discover extensions in a directory (synchronous registration from manifest) */
  async discover(dir: string): Promise<number> {
    let count = 0
    try {
      const entries = await readdir(dir)
      for (const name of entries) {
        const extDir = join(dir, name)
        const s = await stat(extDir).catch(() => null)
        if (!s?.isDirectory()) continue

        const manifest = await this.readManifest(extDir)
        if (!manifest) continue

        this.extensions.set(manifest.id, {
          id: manifest.id,
          dir: extDir,
          manifest,
          status: 'discovered',
        })
        count++
      }
    } catch {
      this.logger.warn(`Failed to scan extension directory: ${dir}`)
    }
    return count
  }

  /**
   * Load an extension's entry module.
   * Uses dynamic import (Bun handles .ts natively).
   */
  async load(id: string): Promise<LoadedExtension | null> {
    const ext = this.extensions.get(id)
    if (!ext) return null
    if (ext.status === 'loaded' || ext.status === 'activated') return ext

    try {
      const entryPath = join(ext.dir, 'index.ts')
      const s = await stat(entryPath).catch(() => null)
      if (!s) {
        ext.status = 'error'
        ext.error = 'No index.ts entry point'
        return ext
      }

      const mod = await import(entryPath)
      ext.entry = mod.default
      ext.status = 'loaded'
      this.logger.debug(`Loaded extension: ${id}`)
    } catch (err) {
      ext.status = 'error'
      ext.error = err instanceof Error ? err.message : String(err)
      this.logger.error(`Failed to load extension ${id}: ${ext.error}`)
    }
    return ext
  }

  /**
   * Activate a loaded extension — call its register() function.
   */
  activate(id: string, api: PluginApi): boolean {
    const ext = this.extensions.get(id)
    if (!ext || ext.status !== 'loaded' || !ext.entry) return false

    try {
      if ('register' in ext.entry) {
        ext.entry.register(api)
      } else if ('registerFull' in ext.entry && ext.entry.registerFull) {
        ext.entry.registerFull(api)
      }
      ext.status = 'activated'
      this.logger.info(`Activated extension: ${id}`)
      return true
    } catch (err) {
      ext.status = 'error'
      ext.error = err instanceof Error ? err.message : String(err)
      this.logger.error(`Failed to activate extension ${id}: ${ext.error}`)
      return false
    }
  }

  /**
   * Load and activate all discovered extensions.
   */
  async activateAll(api: PluginApi): Promise<{ loaded: number; activated: number; errors: number }> {
    let loaded = 0
    let activated = 0
    let errors = 0

    for (const [id] of this.extensions) {
      const ext = await this.load(id)
      if (!ext || ext.status === 'error') {
        errors++
        continue
      }
      loaded++

      if (this.activate(id, api)) {
        activated++
      } else {
        errors++
      }
    }

    return { loaded, activated, errors }
  }

  /** Register a pre-built extension (no disk discovery needed) */
  registerInline(entry: DefinedPluginEntry | DefinedChannelPluginEntry, manifest: ExtensionManifest): void {
    this.extensions.set(entry.id, {
      id: entry.id,
      dir: '',
      manifest,
      entry,
      status: 'loaded',
    })
  }

  // ── Internal ─────────────────────────────────────────────────────────────

  private async scanDirs(dirs: string[]): Promise<void> {
    for (const dir of dirs) {
      await this.discover(dir)
    }
  }

  private async readManifest(dir: string): Promise<ExtensionManifest | null> {
    // Try qubit.plugin.json first, fall back to openclaw.plugin.json
    for (const filename of ['qubit.plugin.json', 'openclaw.plugin.json']) {
      try {
        const raw = await readFile(join(dir, filename), 'utf-8')
        const manifest = parseManifest(raw)
        if (manifest) return manifest
      } catch {
        continue
      }
    }

    // Fall back to package.json with "qubit" or "openclaw" key
    try {
      const raw = await readFile(join(dir, 'package.json'), 'utf-8')
      const pkg = JSON.parse(raw) as Record<string, unknown>
      const extMeta = (pkg.qubit ?? pkg.openclaw) as Record<string, unknown> | undefined
      if (extMeta?.extensions) {
        return {
          id: basename(dir),
          name: (pkg.description as string) ?? basename(dir),
        }
      }
    } catch {
      // no package.json
    }

    return null
  }
}

// ── Default Logger ───────────────────────────────────────────────────────────

const consoleLogger: PluginLogger = {
  info: (msg, ...args) => console.log(`[ext] ${msg}`, ...args),
  warn: (msg, ...args) => console.warn(`[ext] ${msg}`, ...args),
  error: (msg, ...args) => console.error(`[ext] ${msg}`, ...args),
  debug: () => {},
}
