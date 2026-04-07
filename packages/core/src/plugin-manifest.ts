/**
 * Extension manifest — JSON metadata for plugin discovery.
 * Ported from openclaw/src/plugins/manifest.ts
 *
 * Each extension has a qubit.plugin.json (or openclaw.plugin.json) that
 * declares its capabilities without loading any code.
 */

// ── Manifest Schema ──────────────────────────────────────────────────────────

export interface ExtensionManifest {
  /** Unique extension ID */
  id: string
  /** Human-readable name */
  name?: string
  /** Description */
  description?: string
  /** Extension kind */
  kind?: string
  /** Enabled by default */
  enabledByDefault?: boolean

  /** Provider IDs this extension registers */
  providers?: string[]
  /** Channel IDs this extension registers */
  channels?: string[]

  /** Model support hints (prefix matching) */
  modelSupport?: {
    modelPrefixes?: string[]
  }

  /** CLI backends this extension exposes */
  cliBackends?: string[]

  /** Auth env vars by provider */
  providerAuthEnvVars?: Record<string, string[]>

  /** Auth method choices */
  providerAuthChoices?: AuthChoice[]

  /** Contracts: which capability interfaces this extension implements */
  contracts?: {
    webSearchProviders?: string[]
    mediaUnderstandingProviders?: string[]
    speechProviders?: string[]
    transcriptionProviders?: string[]
    memoryProviders?: string[]
    embeddingProviders?: string[]
  }

  /** UI hints for config fields */
  uiHints?: Record<string, UiHint>

  /** JSON Schema for plugin config section */
  configSchema?: Record<string, unknown>
}

export interface AuthChoice {
  provider: string
  method: 'api-key' | 'cli' | 'oauth' | 'device-code'
  choiceId: string
  deprecatedChoiceIds?: string[]
  choiceLabel: string
  choiceHint?: string
  assistantPriority?: number
  groupId?: string
  groupLabel?: string
  groupHint?: string
  optionKey?: string
  cliFlag?: string
  cliOption?: string
  cliDescription?: string
}

export interface UiHint {
  label: string
  help?: string
  sensitive?: boolean
  placeholder?: string
}

// ── Parser ───────────────────────────────────────────────────────────────────

/**
 * Parse a manifest JSON string into a typed ExtensionManifest.
 * Returns null on invalid JSON.
 */
export function parseManifest(json: string): ExtensionManifest | null {
  try {
    const data = JSON.parse(json) as Record<string, unknown>
    if (!data.id || typeof data.id !== 'string') return null
    return data as unknown as ExtensionManifest
  } catch {
    return null
  }
}

/**
 * Validate a manifest has minimum required fields.
 */
export function validateManifest(
  manifest: ExtensionManifest,
): { valid: boolean; errors: string[] } {
  const errors: string[] = []
  if (!manifest.id) errors.push('Missing required field: id')
  if (manifest.providers && !Array.isArray(manifest.providers)) {
    errors.push('providers must be an array')
  }
  if (manifest.channels && !Array.isArray(manifest.channels)) {
    errors.push('channels must be an array')
  }
  return { valid: errors.length === 0, errors }
}
