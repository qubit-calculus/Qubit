#!/usr/bin/env bun
/**
 * Update Homebrew formula with SHA256 checksums from built artifacts.
 *
 * REQ-DIST-04: Automated Homebrew formula maintenance.
 * Called by .github/workflows/release.yml after binaries are built.
 *
 * Usage: bun run scripts/update-homebrew.ts --version 0.2.0 --dist-dir dist/
 */

import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '..')
const FORMULA_PATH = join(ROOT, 'packaging/homebrew/qubit.rb')

// ── Parse args ───────────────────────────────────────────────────────────────

const args = process.argv.slice(2)
function getArg(name: string): string {
  const idx = args.indexOf(name)
  if (idx === -1 || idx + 1 >= args.length) {
    console.error(`Missing required argument: ${name}`)
    process.exit(1)
  }
  return args[idx + 1]!
}

const version = getArg('--version')
const distDir = getArg('--dist-dir')

// ── Read checksums ───────────────────────────────────────────────────────────

function readChecksum(pattern: string): string {
  const files = readdirSync(distDir)
  const sha256File = files.find((f) => f.includes(pattern) && f.endsWith('.sha256'))
  if (!sha256File) {
    console.warn(`No checksum found for pattern: ${pattern}`)
    return 'PLACEHOLDER_SHA256'
  }
  return readFileSync(join(distDir, sha256File), 'utf-8').trim().split(/\s+/)[0]!
}

const checksums: Record<string, string> = {
  PLACEHOLDER_SHA256_DARWIN_ARM64: readChecksum('darwin-arm64'),
  PLACEHOLDER_SHA256_DARWIN_X64: readChecksum('darwin-x64'),
  PLACEHOLDER_SHA256_LINUX_X64: readChecksum('linux-x64'),
}

// ── Update formula ───────────────────────────────────────────────────────────

let formula = readFileSync(FORMULA_PATH, 'utf-8')

// Update version
formula = formula.replace(/version ".*"/, `version "${version}"`)

// Replace each placeholder
for (const [placeholder, hash] of Object.entries(checksums)) {
  formula = formula.replace(new RegExp(placeholder, 'g'), hash)
}

writeFileSync(FORMULA_PATH, formula)

console.log(`Updated ${FORMULA_PATH}:`)
console.log(`  Version: ${version}`)
for (const [key, val] of Object.entries(checksums)) {
  console.log(`  ${key}: ${val}`)
}
