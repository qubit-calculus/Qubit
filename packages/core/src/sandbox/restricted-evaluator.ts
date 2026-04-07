/**
 * Restricted Evaluator — Shadows dangerous globals for plugin code execution.
 *
 * This is NOT true isolation — QuickJS-WASM will replace this in Phase 5.
 * Current approach: Function-based evaluator with strict mode + shadowed globals.
 *
 * Ref: srcodes/openclaw/src/agents/sandbox/sanitize-env-vars.ts (110 lines — env stripping)
 * Ref: srcodes/openclaw/src/agents/sandbox/validate-sandbox-security.ts (403 lines — pre-execution checks)
 *
 * SECURITY NOTE: new Function() is used intentionally here as a restricted
 * evaluator for the WASM plugin sandbox. All dangerous globals are explicitly
 * shadowed to undefined. This is a stepping-stone; QuickJS-WASM provides
 * real isolation in Phase 5.
 */

import type { PluginAPIFacade } from './plugin-api.js'

/**
 * Globals that MUST be shadowed (set to undefined) in the restricted scope.
 * Note: `eval` is NOT shadowable in strict mode (reserved identifier), but
 * strict-mode eval is local-scoped so it cannot bypass the other shadows.
 * All truly dangerous globals (process, require, etc.) are blocked.
 */
const BLOCKED_GLOBALS = [
  'process', 'require', 'globalThis', 'global', 'window',
  'fetch', 'XMLHttpRequest', 'WebSocket',
  'Deno', 'Bun',
  '__dirname', '__filename', 'module', 'exports',
  'importScripts',
] as const

/**
 * Execute plugin code in a restricted scope.
 * Shadows dangerous globals via `var` declarations at the top of a strict
 * function body. Strict-mode eval is local-scoped and cannot bypass shadows.
 *
 * @param code - The plugin JS code to execute
 * @param api - The frozen PluginAPIFacade (only safe methods)
 */
export function executeInRestrictedScope(
  code: string,
  api: PluginAPIFacade,
): void {
  const shadowDeclarations = BLOCKED_GLOBALS
    .map((name) => `var ${name} = undefined;`)
    .join(' ')
  // Intentional use of Function constructor for sandbox evaluator.
  // All dangerous globals are shadowed. QuickJS-WASM replaces this in Phase 5.
  const fn = new Function( // eslint-disable-line no-new-func
    'api',
    `"use strict";\n${shadowDeclarations}\n${code}`,
  )
  fn(api)
}
