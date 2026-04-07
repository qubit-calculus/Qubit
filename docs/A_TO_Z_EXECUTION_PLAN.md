# Qubit A-to-Z Execution Plan

## Purpose

This is the single ordered execution plan for turning Qubit into one first-party agent with four-source parity.

Use this file to answer two questions every day:

1. What do we do next?
2. What do we track to know whether it is actually done?

## Source Of Truth Files

- Strategy and final destination: `docs/UNIFIED_ARCHITECTURE.md`
- Exact parity contract: `docs/FOUR_SOURCE_PARITY_MATRIX.md`
- Milestones and product sequencing: `ROADMAP.md`
- Convergence details and port gates: `implementation_plan.md`

This file is the execution order that sits on top of those documents.

## Working Rules

1. Port from `srcodes/` before redesigning behavior.
2. Do not mark a slice complete until it is wired into the running Qubit runtime.
3. Every slice must cite the upstream source files it ports.
4. Keep CLI, gateway, web, and IDE as surfaces over one runtime, not separate products.
5. Shrink compatibility layers over time; do not add new runtime ownership to them.

## Source Traceability Gate

Every implementation slice must declare one of these modes:

- `direct-port`: behavior is copied as faithfully as possible from an upstream source
- `adapted-port`: behavior is still upstream-derived, but packaging or interfaces changed for Qubit
- `qubit-native-gap`: no upstream source provided the required behavior, so Qubit implements it directly

Rules:

1. Default to `direct-port`.
2. Use `adapted-port` only when Qubit package ownership or surface wiring requires a change.
3. Use `qubit-native-gap` only for true gaps, productization work, or cross-source unification that no upstream project already solved.
4. Any `adapted-port` or `qubit-native-gap` slice must include a short justification.
5. If no upstream file is cited for a capability that already exists in `srcodes/`, the slice is not ready.

## Architecture Guardrails

### Code Standards

1. Write the least code that correctly solves the problem.
2. Prefer simple, direct implementations over abstraction stacks, wrapper pyramids, or generic frameworks.
3. Do not add speculative managers, factories, registries, adapters, or helper layers unless at least two real call sites need them.
4. Reuse existing shared code before creating new utilities.
5. Delete dead code, temporary wrappers, and duplicated logic as integration progresses.
6. No AI slop: no filler abstractions, no near-duplicate helpers, no placeholder architecture, and no comments that only restate obvious code.
7. Every slice must compile, run, or otherwise verify before it is considered integrated.
8. Prefer explicit data flow, small APIs, and readable names over cleverness.

### No God Modules

1. New Qubit-owned modules must have one clear responsibility.
2. Default target: one class or up to three top-level exported functions per file.
3. Default size budget for new or heavily refactored Qubit-owned files: about 150 to 250 lines.
4. If an upstream port lands as a larger transitional file, it must have a follow-up decomposition slice before it can be called fully integrated.
5. No file should simultaneously own runtime orchestration, persistence, UI, policy, and transport concerns.

### Shared Truth Rules

1. Shared contracts live in `@qubit/types`, not duplicated per package.
2. Shared config schemas and runtime settings live in `@qubit/config`.
3. Shared permission, sandbox, path, and redaction rules live in `@qubit/security`.
4. Shared transcript/session persistence lives in `@qubit/sessions`; semantic memory lives in `@qubit/memory`.
5. Shared channel normalization and transport contracts live in `@qubit/channels`.
6. Shared plugin manifests, loaders, and lifecycle hooks live in `@qubit/plugins`.
7. Shared runtime orchestration belongs in `@qubit/runtime` and `@qubit/gateway-core`, not in app entrypoints or CLI-only packages.

### Folder Structure Rules

1. Organize by domain ownership first, then by feature, not by upstream source name.
2. Do not create parallel `openclaw`, `claude`, `hermes`, and `pico` subtrees for the same Qubit-owned concern.
3. Within a package, prefer stable folders such as `contracts`, `runtime`, `services`, `adapters`, `storage`, and `ui` when those distinctions matter.
4. Keep app folders thin: boot, routing, API surface, and presentation only.
5. Put reusable logic in packages, never in `apps/*` unless it is truly app-specific.
6. If multiple surfaces need the same code, extract it immediately instead of copying it.

### Integration Rule

An imported source capability follows the same truth only when:

- the owning package is clear,
- there is one canonical implementation,
- other surfaces consume that implementation instead of forking it,
- and the compatibility layer is shrinking rather than gaining new logic.

### Quality Gate

Do not merge or declare completion for a slice if it is:

- larger than needed,
- more abstract than needed,
- duplicated across surfaces,
- unverified,
- or obviously LLM-shaped instead of engineer-shaped.

## How To Track Work

For each step below, track four things:

- upstream reference files used
- traceability mode: `direct-port` | `adapted-port` | `qubit-native-gap`
- Qubit-owned target package(s)
- verification command or test
- surface wiring status: CLI, gateway, web, IDE

Suggested status labels:

- `not-started`
- `in-progress`
- `ported`
- `wired`
- `verified`

`ported` means code exists.
`wired` means the feature is reachable from the correct Qubit runtime surface.
`verified` means tests or validation prove it works.

### Current Source-Traceability Audit

What is already in good shape:

- planning docs now cite upstream files heavily and define source-derived ownership
- many Qubit files already include `Ported from` or `Reference:` notes

What is still not fully source-clean:

- `apps/gateway-server` still imports `@qubit/qubit-dev` internals directly instead of consuming a Qubit-owned runtime boundary
- multiple extension/provider surfaces still depend on `openclaw/plugin-sdk/*` compatibility imports
- some runtime surfaces are still incomplete or custom and therefore not yet proven as faithful ports

Treat these as active traceability debt until removed or justified.

## Parallel Agent Deployment Rules

1. Use one lead integration agent to own the main branch of truth, merge decisions, and final verification.
2. Use one verification agent when possible to run focused checks and keep parity claims honest.
3. Deploy worker agents by package or workstream ownership, not by random file selection.
4. Do not let two agents edit the same package in the same phase unless one is strictly verification or documentation.
5. Shared contracts must be changed first or by a single designated owner agent.
6. Merge at the end of each phase or workstream checkpoint, not continuously.
7. If a slice crosses `runtime`, `gateway-core`, and `qubit-dev`, assign one lead owner for the runtime API and let other agents consume that API.

## Execution Phases

The A-to-Z plan is the full inventory. These phases are the practical rollout order for parallel execution.

### Phase 0: Control Plane

Purpose:
- Freeze the target, package ownership, and tracking model before heavy implementation.

Maps to A-to-Z steps:
- A
- B

Suggested agents:
- 1 lead integration agent
- 1 package-boundary audit agent
- 1 tracking/docs agent

Parallel workstreams:
- freeze planning docs and parity matrix
- confirm package ownership and exports
- create or maintain the active slice board

Exit criteria:
- package ownership is clear
- planning docs agree
- active tracking board exists

### Phase 1: Claude Code Integration Gate

Purpose:
- Make the existing Claude Code port in `@qubit/qubit-dev` buildable and stop treating it as integrated before it is.

Maps to A-to-Z steps:
- C
- D

Suggested agents:
- 1 lead integration agent
- 1 `qubit-dev` build-health agent
- 1 hook/runtime-contract agent
- 1 gateway-extraction agent

Parallel workstreams:
- replace raw Bun and `MACRO` assumptions with Qubit-owned shims
- fix React and package type resolution
- reconcile hook SDK exports with hook runtime imports
- extract shared runtime APIs so gateway stops importing `@qubit/qubit-dev` internals

Exit criteria:
- `@qubit/qubit-dev` type-checks cleanly
- gateway no longer depends on `@qubit/qubit-dev` internals for shared runtime behavior

### Phase 2: Runtime Spine Extraction

Purpose:
- Make `@qubit/runtime` and `@qubit/gateway-core` the only shared execution spine.

Maps to A-to-Z steps:
- I
- Q

Suggested agents:
- 1 runtime-core agent
- 1 gateway-core agent
- 1 surface-contract agent

Parallel workstreams:
- move orchestration into `packages/runtime`
- move gateway-shared flows into `packages/gateway-core`
- align CLI, gateway, web, and IDE surface contracts to the same runtime model

Exit criteria:
- CLI and gateway run through the same runtime contracts
- surfaces differ in UX, not in core execution behavior

### Phase 3: OpenClaw Foundation Port

Purpose:
- Port the OpenClaw baseline that defines config, plugins, security, sandboxing, and channel runtime behavior.

Maps to A-to-Z steps:
- E
- F
- G
- H

Suggested agents:
- 1 config/plugins agent
- 1 security/sandbox agent
- 1 channels/retry agent

Parallel workstreams:
- config schemas, snapshots, and redaction
- plugin manifests, discovery, loader, and hooks
- sandbox rules, exec policies, and tool policy pipeline
- channel state machine, thread policies, debounce, and retry behavior

Exit criteria:
- OpenClaw baseline rows are ported, wired, and verified in Qubit-owned packages

### Phase 4: Hermes Capability Port

Purpose:
- Port Hermes features that make Qubit operationally stronger: browser, web, skills, session restore, routing, compression, delegation.

Maps to A-to-Z steps:
- J
- K
- L

Suggested agents:
- 1 browser/web agent
- 1 skills/sessions agent
- 1 routing/compression/orchestration agent

Parallel workstreams:
- browser automation and web tooling
- skill manager, skill sync, skill guard, and session restoration
- context compression, credential pools, prompt caching, delegation, and MoA

Exit criteria:
- Hermes baseline rows are ported, wired, and verified in the runtime

### Phase 5: PicoClaw Operations Port

Purpose:
- Port PicoClaw’s operational product layer: auth, identity, channel bus, steering, routing, heartbeat, updater, dashboard auth.

Maps to A-to-Z steps:
- M
- N
- O
- P

Suggested agents:
- 1 auth/identity agent
- 1 bus/channels/steering agent
- 1 routing/store/ops agent

Parallel workstreams:
- auth, PKCE, identity, and dashboard auth
- bus, channel manager, rate limits, and steering queue
- routing classifier, JSONL store, heartbeat, updater, and state handling

Exit criteria:
- PicoClaw baseline rows are ported, wired, and verified in Qubit-owned packages and surfaces

### Phase 6: Compatibility Burn-Down And Surface Cleanup

Purpose:
- Remove transitional ownership and make Qubit look and behave like one product.

Maps to A-to-Z steps:
- R
- U
- V

Suggested agents:
- 1 compatibility-burn-down agent
- 1 surface-unification agent
- 1 branding/product-cleanup agent

Parallel workstreams:
- remove compatibility-owned runtime logic
- remove runtime dependence on `srcodes/`
- clean product strings and fork-shaped seams from CLI, gateway, and web

Exit criteria:
- compatibility layers are thin or removable
- release-facing surfaces read as Qubit

### Phase 7: Verification And Ship Readiness

Purpose:
- Prove parity, stabilize tests, finish packaging, and pass the final sellability gate.

Maps to A-to-Z steps:
- S
- T
- W
- X
- Y
- Z

Suggested agents:
- 1 parity-verification agent
- 1 test-and-validation agent
- 1 release-and-packaging agent

Parallel workstreams:
- verify every parity-matrix row
- stabilize typechecks, package tests, and integration tests
- finish distribution, update flow, and premium-boundary enforcement

Exit criteria:
- Qubit passes the sellability gate from the roadmap
- four-source convergence is closed

## Start Here: First Agent Batch

If you want to start immediately with multiple agents, deploy this first batch:

### Agent 1: `qubit-dev` Build Health

Owns:
- Bun and `MACRO` runtime/type shims
- React typing cleanup

Primary targets:
- `packages/qubit-dev/src/utils/hash.ts`
- `packages/qubit-dev/src/utils/heapDumpService.ts`
- `packages/qubit-dev/src/utils/highlightMatch.tsx`

Verification:
- `bunx tsc -p packages/qubit-dev/tsconfig.json --noEmit`

### Agent 2: Hook SDK Reconciliation

Owns:
- hook type exports and hook runtime alignment

Primary targets:
- `packages/qubit-dev/src/utils/hooks.ts`
- `packages/qubit-dev/src/utils/hooks/AsyncHookRegistry.ts`
- `packages/qubit-dev/src/utils/hooks/execAgentHook.ts`
- `packages/qubit-dev/src/entrypoints/agentSdkTypes.js`

Verification:
- `bunx tsc -p packages/qubit-dev/tsconfig.json --noEmit`

### Agent 3: Gateway Extraction

Owns:
- removal of direct gateway imports from `@qubit/qubit-dev`
- extraction of shared APIs into `@qubit/runtime` or `@qubit/gateway-core`

Primary targets:
- `apps/gateway-server/src/index.ts`
- `packages/runtime/**`
- `packages/gateway-core/**`

Verification:
- search for `@qubit/qubit-dev/` imports under `apps/gateway-server`

### Lead Agent: Integration And Tracking

Owns:
- merge order
- active slice tracking
- conflict resolution between agents
- final verification for Phase 1

Primary targets:
- `docs/A_TO_Z_EXECUTION_PLAN.md`
- `docs/FOUR_SOURCE_PARITY_MATRIX.md`
- `implementation_plan.md`

Verification:
- `bunx tsc -p packages/qubit-dev/tsconfig.json --noEmit`
- import scan for gateway leaks

## Phase Tracking Board

Use this board for fast multi-agent tracking:

```md
| Phase | Workstream | Owner Agent | Target Packages | Status | Verification | Blocker |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | qubit-dev build health | Agent 1 | qubit-dev | in-progress | bunx tsc -p packages/qubit-dev/tsconfig.json --noEmit | Bun/MACRO globals |
| 1 | hook SDK reconciliation | Agent 2 | qubit-dev | not-started | bunx tsc -p packages/qubit-dev/tsconfig.json --noEmit | export mismatch |
| 1 | gateway extraction | Agent 3 | gateway-core,runtime,gateway-server | not-started | grep @qubit/qubit-dev imports | direct imports |
```

## A-to-Z Plan

### A. Lock Product Truth

Goal:
- Keep all planning and implementation aligned to one target: one Qubit runtime, four-source parity, no runtime dependency on `srcodes/`.

Track:
- `ROADMAP.md`
- `docs/UNIFIED_ARCHITECTURE.md`
- `docs/FOUR_SOURCE_PARITY_MATRIX.md`
- `implementation_plan.md`

Exit criteria:
- All four files agree on the same target and no file describes Qubit as a loose bundle of imports.

### B. Make Package Boundaries Real

Goal:
- Use Qubit-owned package boundaries as the permanent landing zone for imported behavior.

Target packages:
- `@qubit/types`
- `@qubit/config`
- `@qubit/security`
- `@qubit/sessions`
- `@qubit/channels`
- `@qubit/plugins`

Track:
- build status of each package
- exports and ownership boundaries

Exit criteria:
- Shared concerns are not landing in app entrypoints or compatibility shims.
- Shared concerns are not duplicated across multiple packages with different source-shaped implementations.

### C. Finish Claude Code Port Build Health

Goal:
- Make `@qubit/qubit-dev` compile and behave as a proper Qubit-owned package.

Current blockers:
- Bun globals are assumed directly
- `MACRO` is assumed directly
- React typing is not clean on the package build path
- hook SDK exports are mismatched

Track:
- `packages/qubit-dev/src/utils/hash.ts`
- `packages/qubit-dev/src/utils/heapDumpService.ts`
- `packages/qubit-dev/src/utils/highlightMatch.tsx`
- `packages/qubit-dev/src/utils/hooks.ts`
- `packages/qubit-dev/src/utils/hooks/AsyncHookRegistry.ts`
- `packages/qubit-dev/src/utils/hooks/execAgentHook.ts`
- `packages/qubit-dev/src/entrypoints/agentSdkTypes.js`

Verification:
- `bunx tsc -p packages/qubit-dev/tsconfig.json --noEmit`

Exit criteria:
- `@qubit/qubit-dev` type-checks cleanly.

### D. Move Shared Claude Code Runtime Out Of The CLI Port

Goal:
- Leave CLI/TUI and IDE presentation in `@qubit/qubit-dev`, but move shared execution logic behind Qubit runtime packages.

Track:
- direct imports from `apps/gateway-server` into `@qubit/qubit-dev/*`
- shared execution logic moved to `@qubit/runtime` or `@qubit/gateway-core`

Verification:
- search for `@qubit/qubit-dev/` imports under `apps/gateway-server`

Exit criteria:
- gateway no longer imports `@qubit/qubit-dev` internals directly.

### E. Port OpenClaw Config System

Goal:
- Make OpenClaw-grade config schemas, runtime snapshots, and redaction first-class Qubit behavior.

Upstream reference:
- `srcodes/openclaw/src/config/schema.ts`
- `srcodes/openclaw/src/config/zod-schema.ts`
- `srcodes/openclaw/src/config/io.ts`
- `srcodes/openclaw/src/config/runtime-snapshot.ts`

Qubit targets:
- `@qubit/config`

Exit criteria:
- Qubit config validation, snapshotting, and redaction are Qubit-owned and tested.

### F. Port OpenClaw Plugin Runtime

Goal:
- Move manifest, discovery, loader, and hook lifecycle into Qubit-owned plugin boundaries.

Upstream reference:
- `srcodes/openclaw/src/plugins/manifest.ts`
- `srcodes/openclaw/src/plugins/discovery.ts`
- `srcodes/openclaw/src/plugins/loader.ts`
- `srcodes/openclaw/src/plugins/hooks.ts`
- `srcodes/openclaw/src/plugins/interactive.ts`

Qubit targets:
- `@qubit/plugins`
- `@qubit/security`

Exit criteria:
- new plugin work no longer depends on `openclaw/plugin-sdk/*` ownership.

### G. Port OpenClaw Security And Sandbox Rules

Goal:
- Bring over path policy, sandbox context, fs bridge, safe-bin handling, exec approvals, and tool policy pipeline.

Upstream reference:
- `srcodes/openclaw/src/agents/sandbox/context.ts`
- `srcodes/openclaw/src/agents/sandbox/docker.ts`
- `srcodes/openclaw/src/agents/sandbox/fs-bridge.ts`
- `srcodes/openclaw/src/infra/exec-safe-bin-policy.ts`
- `srcodes/openclaw/src/infra/exec-command-resolution.ts`
- `srcodes/openclaw/src/infra/exec-approval-forwarder.ts`
- `srcodes/openclaw/src/agents/tool-policy-pipeline.ts`

Qubit targets:
- `@qubit/security`
- `@qubit/tools`
- `@qubit/runtime`

Exit criteria:
- shell and file execution follow Qubit-owned security boundaries derived from OpenClaw behavior.

### H. Port OpenClaw Channel Runtime

Goal:
- Use OpenClaw’s state machine and channel policies as the gateway baseline.

Upstream reference:
- `srcodes/openclaw/src/channels/run-state-machine.ts`
- `srcodes/openclaw/src/channels/thread-binding-id.ts`
- `srcodes/openclaw/src/channels/thread-bindings-policy.ts`
- `srcodes/openclaw/src/channels/mention-gating.ts`
- `srcodes/openclaw/src/channels/inbound-debounce-policy.ts`
- `srcodes/openclaw/src/infra/retry.ts`
- `srcodes/openclaw/src/infra/backoff.ts`
- `srcodes/openclaw/src/infra/retry-policy.ts`

Qubit targets:
- `@qubit/channels`
- `@qubit/gateway-core`

Exit criteria:
- gateway channel execution and retry behavior are Qubit-owned and stable.

### I. Make `@qubit/runtime` The Only Execution Spine

Goal:
- One request path for CLI and gateway: input -> agent core -> tools -> memory/learning -> response.

Track:
- all shared runtime orchestration in `packages/runtime`
- all gateway-shared behavior in `packages/gateway-core`

Exit criteria:
- CLI and gateway use the same runtime spine.

### J. Wire Hermes Browser And Web Tooling

Goal:
- Make browser automation and web extraction/search real Qubit runtime features, not dormant code.

Upstream reference:
- `srcodes/hermes-agent/tools/browser_tool.py`
- `srcodes/hermes-agent/tools/browser_providers/`
- `srcodes/hermes-agent/tools/web_tools.py`

Qubit targets:
- `@qubit/tools`
- `@qubit/runtime`

Exit criteria:
- browser and web tooling are registered, callable, and verified from the correct surfaces.

### K. Wire Hermes Skills And Session Restore

Goal:
- Port Hermes skill manager, skill sync, skill guard, and session restoration into Qubit-owned systems.

Upstream reference:
- `srcodes/hermes-agent/tools/skill_manager_tool.py`
- `srcodes/hermes-agent/tools/skills_guard.py`
- `srcodes/hermes-agent/tools/skills_hub.py`
- `srcodes/hermes-agent/tools/skills_sync.py`
- `srcodes/hermes-agent/acp_adapter/session.py`

Qubit targets:
- `@qubit/skills`
- `@qubit/sessions`
- `@qubit/security`

Exit criteria:
- skills and session restore are not side systems; they are integrated runtime features.

### L. Port Hermes Compression, Routing, And Orchestration

Goal:
- Bring over context compression, credential pools, auxiliary routing, prompt caching, delegation, and MoA.

Upstream reference:
- `srcodes/hermes-agent/agent/context_compressor.py`
- `srcodes/hermes-agent/trajectory_compressor.py`
- `srcodes/hermes-agent/agent/credential_pool.py`
- `srcodes/hermes-agent/agent/auxiliary_client.py`
- `srcodes/hermes-agent/agent/smart_model_routing.py`
- `srcodes/hermes-agent/agent/prompt_caching.py`
- `srcodes/hermes-agent/tools/delegate_tool.py`
- `srcodes/hermes-agent/tools/mixture_of_agents_tool.py`

Qubit targets:
- `@qubit/providers`
- `@qubit/runtime`
- `@qubit/learning`

Exit criteria:
- advanced routing and orchestration are Qubit-owned and runtime-wired.

### M. Port PicoClaw Auth And Identity

Goal:
- Use PicoClaw auth, PKCE, token handling, and identity rules as Qubit’s baseline.

Upstream reference:
- `srcodes/picoclaw/pkg/auth/store.go`
- `srcodes/picoclaw/pkg/auth/token.go`
- `srcodes/picoclaw/pkg/auth/oauth.go`
- `srcodes/picoclaw/pkg/auth/pkce.go`
- `srcodes/picoclaw/pkg/identity/identity.go`

Qubit targets:
- `@qubit/security`
- `@qubit/config`
- `@qubit/gateway-core`

Exit criteria:
- Qubit auth and identity are first-party and stable across surfaces.

### N. Port PicoClaw Bus, Steering, And Channel Manager

Goal:
- Bring over channel queues, rate limits, bus semantics, and interruption/steering behavior.

Upstream reference:
- `srcodes/picoclaw/pkg/channels/manager.go`
- `srcodes/picoclaw/pkg/channels/interfaces.go`
- `srcodes/picoclaw/pkg/bus/bus.go`
- `srcodes/picoclaw/pkg/bus/types.go`
- `srcodes/picoclaw/pkg/agent/steering.go`

Qubit targets:
- `@qubit/channels`
- `@qubit/gateway-core`
- `@qubit/runtime`

Exit criteria:
- multi-channel Qubit runs can be interrupted and resumed with correct state behavior.

### O. Port PicoClaw Routing, Memory Store, And Atomic State

Goal:
- Port rule-based model routing, JSONL memory store patterns, and atomic file operations.

Upstream reference:
- `srcodes/picoclaw/pkg/routing/router.go`
- `srcodes/picoclaw/pkg/routing/classifier.go`
- `srcodes/picoclaw/pkg/providers/factory.go`
- `srcodes/picoclaw/pkg/providers/error_classifier.go`
- `srcodes/picoclaw/pkg/memory/store.go`
- `srcodes/picoclaw/pkg/memory/jsonl.go`
- `srcodes/picoclaw/pkg/fileutil/atomic.go`

Qubit targets:
- `@qubit/providers`
- `@qubit/sessions`
- `@qubit/memory`

Exit criteria:
- routing and store behavior match the upstream expectations and are used by the runtime.

### P. Port PicoClaw Heartbeat, Updater, And Dashboard Auth

Goal:
- Make heartbeat, secure update flow, and dashboard auth/session handling real Qubit product capabilities.

Upstream reference:
- `srcodes/picoclaw/pkg/heartbeat/service.go`
- `srcodes/picoclaw/pkg/state/state.go`
- `srcodes/picoclaw/pkg/updater/updater.go`
- `srcodes/picoclaw/pkg/gateway/gateway.go`
- `srcodes/picoclaw/docs/configuration.md`

Qubit targets:
- `@qubit/runtime`
- `apps/qubit-cli`
- `apps/web-ui`
- `@qubit/gateway-core`

Exit criteria:
- heartbeat, updater, and dashboard auth work as shipped Qubit features.

### Q. Unify Runtime Surfaces

Goal:
- Make CLI, gateway, web, and IDE all sit on the same underlying runtime contracts.

Track:
- CLI entrypoint ownership
- gateway boot ownership
- web UI API ownership
- IDE bridge ownership

Exit criteria:
- surfaces differ in UX only, not in core runtime behavior.

### R. Close Compatibility Leaks

Goal:
- Remove remaining runtime ownership from compatibility packages and source-shaped bridges.

Track:
- `packages/openclaw`
- direct imports that preserve upstream runtime ownership

Exit criteria:
- compatibility packages are thin shims or removable.

### S. Verify Four-Source Parity Row By Row

Goal:
- Mark every row in `docs/FOUR_SOURCE_PARITY_MATRIX.md` as ported, wired, and verified.

Track:
- per-row status
- verification command or test

Exit criteria:
- no matrix row remains unverified.

### T. Stabilize Tests And Validation

Goal:
- Build repeatable validation for runtime, tools, channels, sessions, security, and surfaces.

Track:
- package typechecks
- focused test suites
- integration tests

Exit criteria:
- parity claims are backed by tests, not only source inspection.

### U. Remove Runtime Dependence On `srcodes/`

Goal:
- Make `srcodes/` traceability-only.

Track:
- imports
- build/runtime dependencies

Exit criteria:
- no runtime path imports from `srcodes/`.

### V. Finish Product Identity Cleanup

Goal:
- Remove competitor naming and fork-shaped product seams from shipped surfaces.

Track:
- CLI strings
- web UI strings
- gateway/dashboard strings

Exit criteria:
- release-facing surfaces read as Qubit, not as a bundle of ports.

### W. Wire Distribution And Update Flow

Goal:
- Complete packaging, updater, installers, and build pipeline for the unified product.

Track:
- CLI packaging
- update flow
- release automation

Exit criteria:
- unified runtime can be shipped and updated safely.

### X. Enforce Premium Boundaries Without Breaking Local-First

Goal:
- Keep local/BYO usage intact while gating only Qubit-native premium value.

Track:
- licensing
- premium feature boundaries
- hosted surfaces

Exit criteria:
- monetization rules match the roadmap and do not cripple core local usage.

### Y. Run Final Sellability Verification

Goal:
- Verify runtime unification, parity, product fit, security, updates, and release artifact hygiene.

Track:
- Milestone 5 sellability checks from `ROADMAP.md`

Exit criteria:
- release candidate passes the sellability gate.

### Z. Freeze The Unified Baseline

Goal:
- Declare the four-source rewrite complete and switch future work to Qubit-native evolution rather than convergence.

Track:
- final parity signoff
- final compatibility burn-down status
- release baseline tag

Exit criteria:
- convergence work is closed and future work starts from a fully Qubit-owned base.

## Current Priority Order

If you want the shortest correct sequence to execute right now, do this:

1. Finish `@qubit/qubit-dev` build health.
2. Remove gateway imports from `@qubit/qubit-dev` internals.
3. Make `@qubit/runtime` and `@qubit/gateway-core` the only shared execution spine.
4. Port OpenClaw config/plugin/security/channel baseline.
5. Wire Hermes browser/web/skills/session/runtime features.
6. Port PicoClaw auth/identity/bus/heartbeat/updater/dashboard baseline.
7. Close compatibility leaks.
8. Verify every parity-matrix row.

## Simple Tracking Template

Use this shape for each active slice:

```md
### Slice: <name>
- Status: not-started | in-progress | ported | wired | verified
- Upstream refs:
  - <srcodes path>
- Traceability mode: direct-port | adapted-port | qubit-native-gap
- Divergence note: <why this is not a direct port, if applicable>
- Qubit targets:
  - <package/file>
- Verification:
  - <command/test>
- Surfaces:
  - CLI: no | partial | yes
  - Gateway: no | partial | yes
  - Web: no | partial | yes
  - IDE: no | partial | yes
- Notes:
  - <blocker>
```