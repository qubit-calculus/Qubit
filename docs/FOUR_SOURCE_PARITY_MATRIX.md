# Four-Source Parity Matrix

## Objective

Qubit must reach feature parity with the four reference trees in `srcodes/` without carrying them on the runtime path. This is not a redesign brief. It is a source-driven convergence brief.

Parity means:

- the behavior exists in Qubit-owned TypeScript/Bun packages,
- the behavior is wired into the shipped runtime surfaces where it matters,
- the behavior keeps the upstream safety and operational constraints,
- `srcodes/` remains reference-only.

## Rules

1. Port before redesign. If a capability already exists upstream, copy its behavior and boundaries first.
2. Unify ownership, not behavior. We are changing package placement and naming, not deleting proven runtime features.
3. A capability is not complete until it is wired into the canonical runtime and reachable from the correct surface.
4. Every convergence slice must cite the upstream source files it ports.

## Current Verified Gaps

- The runtime is still split across `packages/runtime`, `packages/qubit-dev`, and `apps/gateway-server`.
- Browser automation exists, but the default runtime wiring is still incomplete.
- OpenClaw-grade plugin/runtime/security boundaries are only partially consolidated.
- Hermes-grade skills, credential pool, context compression, and browser/web orchestration are not yet unified as first-class Qubit runtime features.
- PicoClaw auth, identity, heartbeat, updater, steering, and dashboard auth patterns are not yet fully owned by Qubit packages.
- Claude Code patterns for query orchestration, permissions, tool progress, sessions, bridge flows, and command gating are still spread across mixed layers.

### Current `@qubit/qubit-dev` Integration Blockers

- `@qubit/qubit-dev` does not currently pass package type-checking end-to-end.
- Runtime globals from the Bun/Claude-Code environment are still leaking into the port without a stable Qubit-owned type/runtime contract: `Bun` in `packages/qubit-dev/src/utils/hash.ts` and `packages/qubit-dev/src/utils/heapDumpService.ts`, plus `MACRO` in `packages/qubit-dev/src/utils/heapDumpService.ts`.
- React typing is not fully integrated for the package build path, as seen in `packages/qubit-dev/src/utils/highlightMatch.tsx`.
- The SDK hook type surface is drifted or partially ported: `packages/qubit-dev/src/utils/hooks.ts` and related hook registry files still import missing members from `packages/qubit-dev/src/entrypoints/agentSdkTypes.js`.
- The gateway still reaches into `@qubit/qubit-dev` internals instead of consuming a clean runtime boundary, especially in `apps/gateway-server/src/index.ts`.

These are not cosmetic issues. Until they are closed, the Claude Code rewrite is present in the repository but not fully integrated into Qubit.

## Source Capability Matrix

### OpenClaw

| Capability | Upstream Reference | Qubit Target |
| --- | --- | --- |
| Config schemas, runtime snapshots, redaction | `srcodes/openclaw/src/config/schema.ts`, `srcodes/openclaw/src/config/zod-schema.ts`, `srcodes/openclaw/src/config/io.ts`, `srcodes/openclaw/src/config/runtime-snapshot.ts` | `@qubit/config` |
| Plugin manifests, discovery, hooks, interactive registration | `srcodes/openclaw/src/plugins/manifest.ts`, `srcodes/openclaw/src/plugins/discovery.ts`, `srcodes/openclaw/src/plugins/loader.ts`, `srcodes/openclaw/src/plugins/hooks.ts`, `srcodes/openclaw/src/plugins/interactive.ts` | `@qubit/plugins` |
| Sandbox context, docker execution, fs bridge | `srcodes/openclaw/src/agents/sandbox/context.ts`, `srcodes/openclaw/src/agents/sandbox/docker.ts`, `srcodes/openclaw/src/agents/sandbox/fs-bridge.ts` | `@qubit/security`, `@qubit/tools`, `@qubit/runtime` |
| Safe-bin policy, command resolution, approval forwarding | `srcodes/openclaw/src/infra/exec-safe-bin-policy.ts`, `srcodes/openclaw/src/infra/exec-command-resolution.ts`, `srcodes/openclaw/src/infra/exec-approval-forwarder.ts` | `@qubit/security`, `@qubit/tools` |
| Tool policy pipeline and audit enforcement | `srcodes/openclaw/src/agents/tool-policy-pipeline.ts`, `srcodes/openclaw/src/agents/tool-policy.ts`, `srcodes/openclaw/src/security/audit-tool-policy.ts` | `@qubit/security` |
| Channel run state machine, thread bindings, mention gating, inbound debounce | `srcodes/openclaw/src/channels/run-state-machine.ts`, `srcodes/openclaw/src/channels/thread-binding-id.ts`, `srcodes/openclaw/src/channels/thread-bindings-policy.ts`, `srcodes/openclaw/src/channels/mention-gating.ts`, `srcodes/openclaw/src/channels/inbound-debounce-policy.ts` | `@qubit/channels`, `@qubit/gateway-core` |
| Retry and backoff infrastructure | `srcodes/openclaw/src/infra/backoff.ts`, `srcodes/openclaw/src/infra/retry.ts`, `srcodes/openclaw/src/infra/retry-policy.ts` | `@qubit/gateway-core`, `@qubit/runtime` |
| Cron persistence and reaper behavior | `srcodes/openclaw/src/cron/store.ts`, `srcodes/openclaw/src/cron/service/ops.ts` | `@qubit/runtime`, `@qubit/sessions` |

### Hermes-Agent

| Capability | Upstream Reference | Qubit Target |
| --- | --- | --- |
| Browser automation and provider abstraction | `srcodes/hermes-agent/tools/browser_tool.py`, `srcodes/hermes-agent/tools/browser_providers/` | `@qubit/tools`, `@qubit/runtime` |
| Web search, extraction, crawl orchestration | `srcodes/hermes-agent/tools/web_tools.py` | `@qubit/tools` |
| Skill manager, sync, remote catalog, security scanning | `srcodes/hermes-agent/tools/skill_manager_tool.py`, `srcodes/hermes-agent/tools/skills_guard.py`, `srcodes/hermes-agent/tools/skills_hub.py`, `srcodes/hermes-agent/tools/skills_sync.py` | `@qubit/skills`, `@qubit/security` |
| Session persistence and restoration | `srcodes/hermes-agent/acp_adapter/session.py`, `srcodes/hermes-agent/tools/session_search_tool.py` | `@qubit/sessions` |
| Context compression and trajectory compression | `srcodes/hermes-agent/agent/context_compressor.py`, `srcodes/hermes-agent/trajectory_compressor.py` | `@qubit/runtime`, `@qubit/learning` |
| Credential pool and auxiliary routing chain | `srcodes/hermes-agent/agent/credential_pool.py`, `srcodes/hermes-agent/agent/auxiliary_client.py`, `srcodes/hermes-agent/agent/smart_model_routing.py` | `@qubit/providers`, `@qubit/runtime` |
| Delegation and mixture-of-agents orchestration | `srcodes/hermes-agent/tools/delegate_tool.py`, `srcodes/hermes-agent/tools/mixture_of_agents_tool.py` | `@qubit/runtime`, `@qubit/learning` |
| Cron delivery routing and local/origin delivery modes | `srcodes/hermes-agent/cron/scheduler.py`, `srcodes/hermes-agent/cron/jobs.py` | `@qubit/runtime`, `@qubit/channels` |
| Prompt caching | `srcodes/hermes-agent/agent/prompt_caching.py` | `@qubit/providers`, `@qubit/runtime` |
| Memory manager provider orchestration | `srcodes/hermes-agent/agent/memory_manager.py`, `srcodes/hermes-agent/agent/memory_provider.py`, `srcodes/hermes-agent/agent/builtin_memory_provider.py` | `@qubit/memory`, `@qubit/sessions` |

### Claude Code

| Capability | Upstream Reference | Qubit Target |
| --- | --- | --- |
| Query engine loop, tool pairing, streaming orchestration | `srcodes/claude-code-main/src/QueryEngine.ts` | `@qubit/core`, `@qubit/runtime` |
| Tool base contracts, progress streaming, task lifecycle | `srcodes/claude-code-main/src/Tool.ts`, `srcodes/claude-code-main/src/Task.ts`, `srcodes/claude-code-main/src/services/tools/` | `@qubit/core`, `@qubit/tools` |
| Permission decision types and handlers | `srcodes/claude-code-main/src/types/permissions.ts`, `srcodes/claude-code-main/src/hooks/toolPermission/` | `@qubit/security`, `@qubit/runtime` |
| Session storage and cost state persistence | `srcodes/claude-code-main/src/utils/sessionStorage.ts`, `srcodes/claude-code-main/src/cost-tracker.ts` | `@qubit/sessions`, `@qubit/core` |
| Context loading and memory extraction | `srcodes/claude-code-main/src/context.ts`, `srcodes/claude-code-main/src/memdir/`, `srcodes/claude-code-main/src/services/extractMemories/` | `@qubit/runtime`, `@qubit/memory` |
| CLI/TUI bootstrap and startup parallel prefetch | `srcodes/claude-code-main/src/main.tsx` | `@qubit/qubit-dev`, `apps/qubit-cli` |
| Command routing and feature gating | `srcodes/claude-code-main/src/commands.ts`, `srcodes/claude-code-main/src/commands/` | `@qubit/qubit-dev`, `@qubit/runtime` |
| Plugin dependency resolution and policy | `srcodes/claude-code-main/src/utils/plugins/dependencyResolver.ts`, `srcodes/claude-code-main/src/utils/plugins/pluginLoader.ts`, `srcodes/claude-code-main/src/utils/plugins/pluginPolicy.ts` | `@qubit/plugins`, `@qubit/security` |
| Bridge integration for IDE surfaces | `srcodes/claude-code-main/src/bridge/`, `srcodes/claude-code-main/src/services/lsp/`, `srcodes/claude-code-main/src/services/mcp/` | `@qubit/qubit-dev`, `@qubit/runtime` |

#### Claude Code Port Integration Gate

The Claude Code rewrite only counts as integrated when all of the following are true:

- `@qubit/qubit-dev` passes package type-checking and build validation.
- Bun and build-macro assumptions are moved behind Qubit-owned runtime/type shims instead of leaking as undeclared globals.
- Hook SDK types exported by `packages/qubit-dev/src/entrypoints/agentSdkTypes.js` match the imports used by the hook runtime.
- React and Ink build dependencies resolve cleanly in the Qubit workspace.
- `apps/qubit-cli` may delegate to `@qubit/qubit-dev`, but `apps/gateway-server` must stop importing `@qubit/qubit-dev` internals directly.
- Shared runtime behavior used by both CLI and gateway moves behind `@qubit/runtime` or `@qubit/gateway-core`.

### PicoClaw

| Capability | Upstream Reference | Qubit Target |
| --- | --- | --- |
| Auth store, token auth, OAuth 2.0 + PKCE | `srcodes/picoclaw/pkg/auth/store.go`, `srcodes/picoclaw/pkg/auth/token.go`, `srcodes/picoclaw/pkg/auth/oauth.go`, `srcodes/picoclaw/pkg/auth/pkce.go` | `@qubit/security`, `@qubit/config`, `@qubit/gateway-core` |
| Canonical identity and backward-compatible allowlists | `srcodes/picoclaw/pkg/identity/identity.go` | `@qubit/channels`, `@qubit/security` |
| Channel manager, rate limits, async queues, TTL cleanup | `srcodes/picoclaw/pkg/channels/manager.go`, `srcodes/picoclaw/pkg/channels/interfaces.go` | `@qubit/channels`, `@qubit/gateway-core` |
| Bus and steering queue | `srcodes/picoclaw/pkg/bus/bus.go`, `srcodes/picoclaw/pkg/bus/types.go`, `srcodes/picoclaw/pkg/agent/steering.go`, `srcodes/picoclaw/docs/design/steering-spec.md` | `@qubit/gateway-core`, `@qubit/runtime` |
| Rule-based model routing and provider factory | `srcodes/picoclaw/pkg/routing/router.go`, `srcodes/picoclaw/pkg/routing/classifier.go`, `srcodes/picoclaw/pkg/providers/factory.go`, `srcodes/picoclaw/pkg/providers/error_classifier.go` | `@qubit/providers` |
| JSONL memory store and atomic file operations | `srcodes/picoclaw/pkg/memory/store.go`, `srcodes/picoclaw/pkg/memory/jsonl.go`, `srcodes/picoclaw/pkg/fileutil/atomic.go` | `@qubit/sessions`, `@qubit/memory` |
| Heartbeat loop driven by workspace files | `srcodes/picoclaw/pkg/heartbeat/service.go`, `srcodes/picoclaw/pkg/state/state.go` | `@qubit/runtime`, `@qubit/config` |
| Secure self-update flow | `srcodes/picoclaw/pkg/updater/updater.go` | `apps/qubit-cli`, `@qubit/runtime` |
| Web dashboard auth and session model | `srcodes/picoclaw/pkg/gateway/gateway.go`, `srcodes/picoclaw/docs/configuration.md` | `apps/web-ui`, `@qubit/gateway-core` |
| Sensitive-data filtering | `srcodes/picoclaw/pkg/config/security.go`, `srcodes/picoclaw/pkg/config/config.go` | `@qubit/security` |

## Convergence Order

### Wave 1: Shared Ownership

- OpenClaw config, plugin, sandbox, and policy layers become first-class Qubit packages.
- Claude Code query/tool/permission/session patterns become the canonical runtime loop.
- PicoClaw auth, identity, and atomic state patterns become the baseline for Qubit security and gateway state.

### Wave 2: Surface-Visible Capabilities

- Hermes skills, browser/web tooling, session restore, and delegation are wired into the runtime.
- OpenClaw channel state handling and retry behavior become the gateway baseline.
- PicoClaw dashboard auth, heartbeat, and updater flows are surfaced in web and CLI delivery layers.

### Wave 3: Optimization and Recovery

- Hermes credential pooling, prompt caching, compression, and MoA land in providers/runtime/learning.
- Claude Code bridge, startup prefetch, command gating, and progress streaming are normalized across developer surfaces.
- PicoClaw steering queue and bus semantics are adopted for interruptible multi-channel runs.

## Definition Of Parity

Qubit has four-source parity only when all of the following are true:

- every row in this matrix has a Qubit-owned implementation,
- the implementation is wired into the runtime or surface where the upstream feature mattered,
- the upstream safety behavior is preserved,
- tests and docs cite the upstream source file used as the reference,
- no runtime path imports from `srcodes/`.