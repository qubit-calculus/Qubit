/**
 * Resolve environment variable with multi-prefix fallback for migration.
 * Priority: QUBIT_* → OPENCLAW_* → CLAUDE_CODE_* → undefined
 *
 * Pattern: srcodes/openclaw/src/config/config-env-vars.ts (collectConfigRuntimeEnvVars)
 * Pattern: srcodes/hermes-agent/hermes_constants.py:11-17 (get_hermes_home single source)
 */
const _warned = new Set<string>();

/**
 * Legacy prefix fallback chain. When a QUBIT_* variable is requested,
 * we check OPENCLAW_* then CLAUDE_CODE_* as fallbacks, emitting a
 * one-time deprecation warning per legacy variable name.
 *
 * Non-QUBIT_ names pass through to process.env directly with no
 * fallback logic (e.g. resolveEnv('PATH') === process.env.PATH).
 */
const LEGACY_PREFIXES = [
  { from: /^QUBIT_/, to: "OPENCLAW_" },
  { from: /^QUBIT_/, to: "CLAUDE_CODE_" },
] as const;

export function resolveEnv(name: string): string | undefined {
  const value = process.env[name];
  if (value !== undefined && value !== "") return value;

  for (const { from, to } of LEGACY_PREFIXES) {
    const legacyName = name.replace(from, to);
    if (legacyName === name) continue;
    const legacy = process.env[legacyName];
    if (legacy !== undefined && legacy !== "") {
      if (!_warned.has(legacyName)) {
        console.warn(`[Qubit] Deprecation: ${legacyName} → rename to ${name}`);
        _warned.add(legacyName);
      }
      return legacy;
    }
  }

  return undefined;
}

/**
 * Reset the deprecation-warning dedup set. Only for tests.
 */
export function _resetWarnings(): void {
  _warned.clear();
}
