import type { UpdateChannel } from '../license/types.js'

export type UpdateProduct = 'qubit' | 'qubit-dev' | 'qubit-launcher'

export interface UpdateManifest {
  manifest_version: number
  product: UpdateProduct
  channel: UpdateChannel
  version: string
  platform: string
  arch: string
  artifact_url: string
  artifact_sha256: string
  min_supported_version?: string
  notes_url?: string
  published_at?: string
}

export interface SignedUpdateManifest extends UpdateManifest {
  signature: string
}

export interface ManifestVerifyResult {
  valid: boolean
  manifest?: UpdateManifest
  error?: string
}

function base64UrlDecode(s: string): Uint8Array {
  let padded = s.replace(/-/g, '+').replace(/_/g, '/')
  switch (padded.length % 4) {
    case 2:
      padded += '=='
      break
    case 3:
      padded += '='
      break
  }
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return copy.buffer
}

function canonicalize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((entry) => canonicalize(entry)).join(',')}]`
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))

    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${canonicalize(entry)}`).join(',')}}`
  }

  return JSON.stringify(value)
}

let cachedKey: CryptoKey | null = null
let cachedPem = ''

async function importPublicKey(pem: string): Promise<CryptoKey> {
  if (cachedKey && cachedPem === pem) return cachedKey

  const pemBody = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\s/g, '')

  const der = Uint8Array.from(atob(pemBody), (c) => c.charCodeAt(0))
  const key = await crypto.subtle.importKey(
    'spki',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  )

  cachedKey = key
  cachedPem = pem
  return key
}

export async function verifySignedManifest(
  signedManifest: SignedUpdateManifest,
  publicKeyPem: string,
): Promise<ManifestVerifyResult> {
  try {
    const { signature, ...manifest } = signedManifest
    if (!signature) {
      return { valid: false, error: 'Manifest is missing signature' }
    }

    const key = await importPublicKey(publicKeyPem)
    const data = new TextEncoder().encode(canonicalize(manifest))
    const signatureBytes = toArrayBuffer(base64UrlDecode(signature))

    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      signatureBytes,
      data,
    )

    if (!valid) {
      return { valid: false, error: 'Invalid manifest signature' }
    }

    return { valid: true, manifest }
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

export function resetManifestKeyCache(): void {
  cachedKey = null
  cachedPem = ''
}
