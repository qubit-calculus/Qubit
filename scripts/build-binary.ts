#!/usr/bin/env bun
// ─── Build Binary ─────────────────────────────────────────────────────────────
// Compiles Qubit CLI into a single native executable via `bun build --compile`.
// Reference: openclaw/scripts/package-mac-dist.sh — build-stamp system.

import { $ } from 'bun'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ENTRY = 'apps/qubit-cli/src/index.ts'
const ROOT = join(import.meta.dir, '..')

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
const version = pkg.version ?? '0.1.0'

// Parse CLI args
const args = process.argv.slice(2)
const targetIdx = args.indexOf('--target')
const target = targetIdx !== -1 ? args[targetIdx + 1] : undefined
const outfile = args.includes('--outfile')
  ? args[args.indexOf('--outfile') + 1]
  : `qubit-${version}${target ? `-${target}` : ''}`

const TARGETS = ['bun-linux-x64', 'bun-linux-arm64', 'bun-darwin-arm64', 'bun-darwin-x64', 'bun-windows-x64'] as const

async function build(buildTarget?: string) {
  const targetArgs = buildTarget ? ['--target', buildTarget] : []
  const out = buildTarget ? `dist/${outfile}` : `dist/qubit`

  console.log(`Building: ${out}${buildTarget ? ` (${buildTarget})` : ''}`)

  await $`mkdir -p dist`
  await $`bun build ${ENTRY} --compile --minify ${targetArgs} --outfile ${out}`.cwd(ROOT)

  console.log(`Built: ${out}`)

  // Generate SHA-256 checksum
  const checksumResult = await $`sha256sum ${out}`.cwd(ROOT).text()
  const checksum = checksumResult.split(' ')[0]
  await $`echo ${checksum} > ${out}.sha256`.cwd(ROOT)
  console.log(`Checksum: ${checksum}`)
}

async function buildAll() {
  for (const t of TARGETS) {
    await build(t)
  }
}

// Entry
if (args.includes('--all')) {
  await buildAll()
} else {
  await build(target)
}

console.log(`\nQubit v${version} build complete.`)
