/**
 * Credential encryption — ported from picoclaw/pkg/credential/
 *
 * AES-256-GCM with HKDF-SHA256 key derivation.
 * Supports enc:// encrypted, file:// file-based, and plaintext formats.
 */

import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { join, resolve, dirname, normalize } from 'node:path'
import { homedir } from 'node:os'

// ── Constants ────────────────────────────────────────────────────────────────

const SALT_LENGTH = 16
const NONCE_LENGTH = 12
const KEY_LENGTH = 32
const HKDF_INFO = 'picoclaw-credential-v1'
const ENC_PREFIX = 'enc://'
const FILE_PREFIX = 'file://'

// ── Key Derivation ───────────────────────────────────────────────────────────

/**
 * Derive a 32-byte AES key from passphrase + SSH key material via HKDF-SHA256.
 *
 * ikm = HMAC-SHA256(key=SHA256(sshKeyBytes), msg=passphrase)
 * finalKey = HKDF-SHA256(ikm, salt, info="picoclaw-credential-v1", 32 bytes)
 */
async function deriveKey(
  passphrase: string,
  sshKeyBytes: Uint8Array,
  salt: Uint8Array,
): Promise<Uint8Array> {
  const { createHash } = await import('node:crypto')

  // Step 1: IKM = HMAC(SHA256(sshKey), passphrase)
  const keyHash = createHash('sha256').update(sshKeyBytes).digest()
  const ikm = createHmac('sha256', keyHash).update(passphrase).digest()

  // Step 2: HKDF Extract — PRK = HMAC(salt, ikm)
  const prk = createHmac('sha256', salt).update(ikm).digest()

  // Step 3: HKDF Expand — output = HMAC(PRK, info || 0x01) truncated to KEY_LENGTH
  const info = Buffer.from(HKDF_INFO, 'utf-8')
  const t1Input = Buffer.alloc(info.length + 1)
  info.copy(t1Input)
  t1Input[info.length] = 0x01
  const okm = createHmac('sha256', prk).update(t1Input).digest()

  return new Uint8Array(okm.buffer, okm.byteOffset, KEY_LENGTH)
}

// ── Encrypt / Decrypt ────────────────────────────────────────────────────────

/**
 * Encrypt plaintext and return `enc://base64(salt || nonce || ciphertext || tag)`.
 */
export async function encrypt(
  plaintext: string,
  passphrase: string,
  sshKeyBytes: Uint8Array,
): Promise<string> {
  const salt = randomBytes(SALT_LENGTH)
  const nonce = randomBytes(NONCE_LENGTH)
  const key = await deriveKey(passphrase, sshKeyBytes, salt)

  const cipher = createCipheriv('aes-256-gcm', key, nonce)
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf-8'),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()

  const blob = Buffer.concat([salt, nonce, encrypted, tag])
  return `${ENC_PREFIX}${blob.toString('base64')}`
}

/**
 * Decrypt an `enc://` blob back to plaintext.
 */
export async function decrypt(
  encValue: string,
  passphrase: string,
  sshKeyBytes: Uint8Array,
): Promise<string> {
  if (!encValue.startsWith(ENC_PREFIX)) {
    throw new Error('Invalid encrypted value: missing enc:// prefix')
  }

  const blob = Buffer.from(encValue.slice(ENC_PREFIX.length), 'base64')
  if (blob.length < SALT_LENGTH + NONCE_LENGTH + 16) {
    throw new Error('Encrypted blob too short')
  }

  const salt = blob.subarray(0, SALT_LENGTH)
  const nonce = blob.subarray(SALT_LENGTH, SALT_LENGTH + NONCE_LENGTH)
  const authTagStart = blob.length - 16
  const ciphertext = blob.subarray(SALT_LENGTH + NONCE_LENGTH, authTagStart)
  const tag = blob.subarray(authTagStart)

  const key = await deriveKey(passphrase, sshKeyBytes, salt)

  const decipher = createDecipheriv('aes-256-gcm', key, nonce)
  decipher.setAuthTag(tag)
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ])
  return decrypted.toString('utf-8')
}

// ── Resolver ─────────────────────────────────────────────────────────────────

export interface ResolverConfig {
  configDir: string
  sshKeyPath?: string
  passphrase?: string
}

/**
 * Resolve a credential value from one of three formats:
 *   - plaintext: returned as-is
 *   - file://name.key: read from configDir/name.key (path traversal protected)
 *   - enc://base64: decrypt with passphrase + SSH key
 */
export async function resolveCredential(
  value: string,
  config: ResolverConfig,
): Promise<string> {
  if (value.startsWith(ENC_PREFIX)) {
    if (!config.passphrase) {
      throw new Error('Passphrase required to decrypt credential')
    }
    const sshKeyBytes = await loadSshKey(config.sshKeyPath)
    return decrypt(value, config.passphrase, sshKeyBytes)
  }

  if (value.startsWith(FILE_PREFIX)) {
    const filename = value.slice(FILE_PREFIX.length)
    return readCredentialFile(config.configDir, filename)
  }

  return value
}

async function readCredentialFile(
  configDir: string,
  filename: string,
): Promise<string> {
  // Path traversal protection
  const resolved = resolve(configDir, filename)
  const normalizedDir = normalize(configDir)
  if (!resolved.startsWith(normalizedDir)) {
    throw new Error('Path traversal detected in credential file reference')
  }

  return (await readFile(resolved, 'utf-8')).trim()
}

// ── SSH Key Loading ──────────────────────────────────────────────────────────

const SSH_KEY_CANDIDATES = [
  () => process.env.QUBIT_SSH_KEY_PATH,
  () => join(homedir(), '.ssh', 'qubit_ed25519.key'),
  () => join(homedir(), '.ssh', 'id_ed25519'),
]

async function loadSshKey(explicitPath?: string): Promise<Uint8Array> {
  if (explicitPath) {
    return new Uint8Array(await readFile(explicitPath))
  }

  for (const candidate of SSH_KEY_CANDIDATES) {
    const path = candidate()
    if (!path) continue
    try {
      await stat(path)
      return new Uint8Array(await readFile(path))
    } catch {
      continue
    }
  }

  throw new Error(
    'No SSH key found. Set QUBIT_SSH_KEY_PATH or place a key at ~/.ssh/qubit_ed25519.key',
  )
}

/**
 * Validate that a path is within allowed SSH key locations.
 */
export function isAllowedSshKeyPath(path: string): boolean {
  const norm = normalize(resolve(path))
  const sshDir = normalize(join(homedir(), '.ssh'))
  const qubitDir = normalize(join(homedir(), '.qubit'))

  if (norm.startsWith(sshDir + '/') || norm === sshDir) return true
  if (norm.startsWith(qubitDir + '/') || norm === qubitDir) return true

  const envPath = process.env.QUBIT_SSH_KEY_PATH
  if (envPath && normalize(resolve(envPath)) === norm) return true

  return false
}
