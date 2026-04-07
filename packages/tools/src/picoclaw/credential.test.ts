import { describe, test, expect } from 'bun:test'
import { encrypt, decrypt, isAllowedSshKeyPath } from './credential'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { homedir } from 'node:os'

describe('encrypt/decrypt', () => {
  const sshKey = randomBytes(64) // fake SSH key bytes
  const passphrase = 'test-passphrase-123'

  test('roundtrip encrypt then decrypt', async () => {
    const plaintext = 'my-secret-api-key'
    const encrypted = await encrypt(plaintext, passphrase, sshKey)

    expect(encrypted).toStartWith('enc://')
    expect(encrypted).not.toContain(plaintext)

    const decrypted = await decrypt(encrypted, passphrase, sshKey)
    expect(decrypted).toBe(plaintext)
  })

  test('different plaintexts produce different ciphertexts', async () => {
    const a = await encrypt('secret-a', passphrase, sshKey)
    const b = await encrypt('secret-b', passphrase, sshKey)
    expect(a).not.toBe(b)
  })

  test('same plaintext produces different ciphertexts (random salt/nonce)', async () => {
    const a = await encrypt('same', passphrase, sshKey)
    const b = await encrypt('same', passphrase, sshKey)
    expect(a).not.toBe(b)
  })

  test('wrong passphrase fails to decrypt', async () => {
    const encrypted = await encrypt('secret', passphrase, sshKey)
    await expect(decrypt(encrypted, 'wrong-pass', sshKey)).rejects.toThrow()
  })

  test('wrong key fails to decrypt', async () => {
    const encrypted = await encrypt('secret', passphrase, sshKey)
    const wrongKey = randomBytes(64)
    await expect(decrypt(encrypted, passphrase, wrongKey)).rejects.toThrow()
  })

  test('invalid prefix throws', async () => {
    await expect(decrypt('plain-text', passphrase, sshKey)).rejects.toThrow('missing enc://')
  })
})

describe('isAllowedSshKeyPath', () => {
  test('allows paths in ~/.ssh/', () => {
    expect(isAllowedSshKeyPath(join(homedir(), '.ssh', 'id_ed25519'))).toBe(true)
  })

  test('allows paths in ~/.qubit/', () => {
    expect(isAllowedSshKeyPath(join(homedir(), '.qubit', 'key.pem'))).toBe(true)
  })

  test('rejects paths outside allowed dirs', () => {
    expect(isAllowedSshKeyPath('/tmp/evil-key')).toBe(false)
  })
})
