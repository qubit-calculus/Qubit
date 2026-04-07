#!/usr/bin/env bun
/**
 * Qubit CLI — Thin entrypoint that delegates to @qubit/qubit-dev.
 *
 * The real CLI lives in packages/qubit-dev/src/entrypoints/cli.tsx
 * (ported from Claude Code). It provides the full React+Ink TUI,
 * 48 tools, commander CLI parsing, MCP, plugins, auth, and sessions.
 *
 * Build-time shims (MACRO, bun:bundle) are provided by preload.ts
 * via bunfig.toml — they run before any module evaluation.
 *
 * Boot sequence:
 * 1. License gate (REQ-DRM-02) — checks QUBIT_LICENSE_KEY or cache
 * 2. OTA update check (REQ-DIST-05) — non-blocking background check
 * 3. Delegate to full CLI
 */
import { LicenseGate } from '@qubit/core/license';
import { checkForUpdate } from '@qubit/core/distribution';

// ── Embedded public key for license verification ─────────────────────
// In production, this comes from the build step. During development,
// licensing is skipped when no key is configured.
const QUBIT_LICENSE_PUBLIC_KEY = process.env.QUBIT_LICENSE_PUBLIC_KEY ?? '';

async function boot() {
  // ── 1. License gate ────────────────────────────────────────────────
  if (QUBIT_LICENSE_PUBLIC_KEY) {
    const gate = new LicenseGate({
      publicKey: QUBIT_LICENSE_PUBLIC_KEY,
      issuer: 'qubit.sh',
      audience: 'qubit-cli',
    });

    const state = await gate.enforce();

    // Expose degradation mode to downstream modules
    process.env.QUBIT_LICENSE_MODE = state.mode;
    process.env.QUBIT_LICENSE_TIER = state.tier;

    if (state.message) {
      console.error(`[license] ${state.message}`);
    }

    if (state.mode === 'blocked') {
      console.error('[license] Access denied. Please renew your subscription at https://qubit.sh');
      process.exit(1);
    }
  }

  // ── 2. OTA update check (non-blocking) ─────────────────────────────
  const version = (globalThis as any).MACRO?.VERSION ?? '0.1.0';
  checkForUpdate({
    owner: 'qubit-ai',
    repo: 'qubit',
    currentVersion: version,
    execPath: process.execPath,
  }).then((msg) => {
    if (msg) console.error(`[update] ${msg}`);
  }).catch(() => { /* never block boot */ });

  // ── 3. Delegate to full CLI ────────────────────────────────────────
  await import('@qubit/qubit-dev/entrypoints/cli');
}

boot();
