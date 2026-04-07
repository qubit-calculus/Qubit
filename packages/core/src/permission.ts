import type { PermissionMode, ToolExecutionContext } from './types/index.js'

// ─── Permission System ────────────────────────────────────────────────────────
// Controls what tools can run and how they escalate to the user.
// Inspired by claude-code-main/src/hooks/toolPermission/

export type PermissionResult =
  | { granted: true }
  | { granted: false; reason: string }

export interface PermissionRuleSet {
  /** Exact tool names that are always allowed */
  allowlist: Set<string>
  /** Exact tool names that are never allowed */
  denylist: Set<string>
  /** Global permission mode */
  mode: PermissionMode
}

export class PermissionManager {
  constructor(private readonly rules: PermissionRuleSet) {}

  async check(
    toolName: string,
    context: ToolExecutionContext,
    promptUser?: (tool: string, description: string) => Promise<boolean>,
  ): Promise<PermissionResult> {
    const { mode, allowlist, denylist } = this.rules

    // Hard deny
    if (denylist.has(toolName)) {
      return { granted: false, reason: `Tool "${toolName}" is in the denylist.` }
    }

    // Hard allow (bypassPermissions or allowlist)
    if (mode === 'bypassPermissions' || allowlist.has(toolName)) {
      return { granted: true }
    }

    // Auto mode — always allow
    if (mode === 'auto') {
      return { granted: true }
    }

    // Plan mode — only read-only tools
    if (mode === 'plan') {
      return {
        granted: false,
        reason: `Tool "${toolName}" requires write access but plan mode is active.`,
      }
    }

    // Default mode — prompt user
    if (promptUser) {
      const approved = await promptUser(
        toolName,
        `Qubit wants to run tool: ${toolName}`,
      )
      return approved ? { granted: true } : { granted: false, reason: 'User denied.' }
    }

    // No prompt handler — deny by default for safety
    return { granted: false, reason: 'No permission handler configured.' }
  }

  static default(): PermissionManager {
    return new PermissionManager({
      mode: 'default',
      allowlist: new Set(['bash', 'read', 'glob', 'grep', 'web_fetch', 'web_search']),
      denylist: new Set(),
    })
  }

  static auto(): PermissionManager {
    return new PermissionManager({
      mode: 'auto',
      allowlist: new Set(),
      denylist: new Set(),
    })
  }
}
