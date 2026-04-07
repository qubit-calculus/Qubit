/**
 * Bun preload shim — provides build-time-only modules and macros at dev runtime.
 *
 * `bun:bundle` exports `feature()` which is a build-time dead code gate.
 * At runtime (unbundled), all features return false.
 *
 * `MACRO` is normally inlined by `bun build`. We define it as a global
 * so unbundled source can reference MACRO.VERSION etc.
 */

// Build-time macro shim
;(globalThis as any).MACRO = {
  VERSION: '0.1.0',
  BUILD_TIME: new Date().toISOString(),
  FEEDBACK_CHANNEL: 'https://github.com/qubit-calculus/Qubit/issues',
  ISSUES_EXPLAINER: 'report issues at https://github.com/qubit-calculus/Qubit/issues',
  PACKAGE_URL: 'https://github.com/qubit-calculus/Qubit',
  NATIVE_PACKAGE_URL: 'https://github.com/qubit-calculus/Qubit/releases',
  VERSION_CHANGELOG: '',
};

// bun:bundle virtual module shim
Bun.plugin({
  name: 'qubit-dev-shims',
  setup(builder) {
    builder.module('bun:bundle', () => ({
      exports: {
        feature: (_name: string) => false,
      },
      loader: 'object',
    }));

    // color-diff-napi: native addon that ships empty on non-matching platforms
    builder.module('color-diff-napi', () => ({
      exports: {
        __esModule: true,
        default: {},
        ColorDiff: class { diff() { return []; } },
        ColorFile: class {},
        getSyntaxTheme: () => ({}),
        SyntaxTheme: class {},
      },
      loader: 'object',
    }));

    // Anthropic-internal packages (not publicly available)
    // Must explicitly list named exports for ESM resolution
    const noopFn = (..._args: any[]) => ({});
    const noopClass = class {};

    const internalModules: Record<string, Record<string, any>> = {
      '@ant/claude-for-chrome-mcp': {
        BROWSER_TOOLS: [],
      },
      '@ant/computer-use-input': {},
      '@ant/computer-use-mcp': {
        API_RESIZE_PARAMS: {},
        bindSessionContext: noopFn,
        buildComputerUseTools: noopFn,
        ComputerUseSessionContext: noopClass,
        CuCallToolResult: noopClass,
        CuPermissionRequest: noopClass,
        CuPermissionResponse: noopClass,
        DEFAULT_GRANT_FLAGS: {},
        ScreenshotDims: noopClass,
        targetImageSize: noopFn,
      },
      '@ant/computer-use-mcp/sentinelApps': {},
      '@ant/computer-use-mcp/types': {},
      '@ant/computer-use-swift': {
        ComputerUseAPI: noopClass,
      },
      '@anthropic-ai/claude-agent-sdk': {
        PermissionMode: {},
      },
      '@anthropic-ai/mcpb': {
        McpbManifest: noopClass,
      },
      '@anthropic-ai/sandbox-runtime': {
        BaseSandboxManager: noopClass,
        NetworkRestrictionConfig: noopClass,
        SandboxAskCallback: noopFn,
        SandboxDependencyCheck: noopClass,
        SandboxManager: noopClass,
        SandboxRuntimeConfig: noopClass,
        SandboxRuntimeConfigSchema: { parse: noopFn, safeParse: noopFn },
        SandboxViolationEvent: noopClass,
        SandboxViolationStore: noopClass,
      },
    };

    for (const [pkg, exports] of Object.entries(internalModules)) {
      builder.module(pkg, () => ({
        exports: { __esModule: true, default: {}, ...exports },
        loader: 'object',
      }));
    }
  },
});
