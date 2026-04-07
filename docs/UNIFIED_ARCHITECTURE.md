# Qubit Unified Architecture

## Objective

Qubit should absorb the useful behavior of OpenClaw, Claude Code, Hermes-Agent, and PicoClaw into one Qubit-owned TypeScript/Bun runtime. The `srcodes/` tree remains a reference library, not a runtime dependency.

See `docs/FOUR_SOURCE_PARITY_MATRIX.md` for the exact capability baseline and upstream source file map. Architecture work is not complete until that matrix is satisfied.

## Reference-Driven Convergence Rules

1. Port upstream behavior before redesigning it.
2. Package cleanup is allowed; feature deletion is not.
3. A feature only counts when it is wired into the runtime surface where users expect it.
4. Every convergence change should cite the upstream `srcodes/` file that defined the behavior.
5. Any divergence from upstream behavior must be written down as either an adapted port or a true Qubit-native gap.

## Structural Guardrails

### Code Quality Direction

1. Qubit code should follow minimal, production-oriented engineering standards: less code, fewer layers, clearer ownership.
2. Prefer direct implementations that work over elaborate abstraction systems.
3. Avoid speculative architecture. Add abstractions only after repeated concrete use proves the need.
4. Remove duplicate or transitional code instead of preserving parallel implementations indefinitely.
5. No AI slop: no filler wrappers, no fake extensibility, no cargo-cult patterns, and no placeholder modules that only forward calls.
6. New code should be easy for a strong engineer to understand quickly without reading a chain of indirection.

### No God Modules

1. New Qubit-owned files should keep one responsibility and one ownership boundary.
2. Default target for new or refactored files: one class or up to three top-level exported functions.
3. Default size budget for Qubit-owned modules is about 150 to 250 lines; larger transitional ports must be decomposed before the slice is considered integrated.
4. Runtime orchestration, transport adapters, persistence, UI, and policy logic should not be owned by the same file.

### One Shared Truth Per Concern

1. One config truth in `@qubit/config`.
2. One security and sandbox truth in `@qubit/security`.
3. One runtime execution truth in `@qubit/runtime` and `@qubit/gateway-core`.
4. One session truth in `@qubit/sessions` and one semantic memory truth in `@qubit/memory`.
5. One channel truth in `@qubit/channels`.
6. One plugin truth in `@qubit/plugins`.

### Folder Structure Direction

1. Folder layout follows Qubit-owned domains, not upstream repo names.
2. Apps stay thin and do not become shared logic containers.
3. Reusable logic moves into packages immediately when more than one surface needs it.
4. Compatibility packages can preserve imports temporarily, but they must not become the permanent home of business logic.
5. Folder growth should follow domain decomposition, not arbitrary utility dumping.

## Review Findings

- `@qubit/core` currently mixes too many concerns: effect contracts, query execution, permission policy, plugin-facing contracts, and runtime-adjacent helpers.
- The runtime is fragmented across `packages/runtime`, `packages/qubit-dev`, `apps/qubit-cli`, and `apps/gateway-server`, so Qubit still behaves like several stitched systems instead of one product.
- Channel, provider, and plugin concerns are not isolated cleanly enough. Too much source-shaped behavior still lands in transitional locations instead of stable Qubit-owned domains.
- First-class shared packages for config, security, sessions, channels, and plugins are missing, which forces new code into overloaded packages.

## Source Domain Extraction

| Source | Domains Qubit Should Keep |
| --- | --- |
| OpenClaw | channels, gateway behavior, sandbox boundaries, extension lifecycle, plugin manifests, operational security |
| Claude Code | query engine ergonomics, coding workflow UX, CLI/TUI patterns, command routing, tool orchestration |
| Hermes-Agent | advanced tools, session persistence, credential pools, smart routing, cron, compression, learning loop patterns |
| PicoClaw | auth, device identity, heartbeat, update flow, lightweight service boundaries, dashboard integration patterns |

## Target Package Map

```text
apps/
  gateway-server/        delivery surface only
  qubit-cli/             delivery surface only
  web-ui/                delivery surface only

packages/
  types/                 shared contracts and cross-package envelopes
  core/                  effect algebra, query engine, model-agnostic agent contracts
  config/                env loading, workspace config, model catalog, runtime settings
  security/              permission policy, path policy, secret scanning, sandbox rules
  tools/                 executable tool implementations and middleware
  providers/             provider adapters, routing, credential pools, model selection
  runtime/               canonical execution spine used by CLI and gateway
  sessions/              transcript persistence, search, replay, repair
  memory/                semantic memory, embeddings, sync-safe storage
  skills/                skill registry, manifests, discovery, installation
  learning/              critic, distiller, healing, background synthesis
  channels/              transport adapters and message normalization
  plugins/               plugin SDK, loader, activation boundary, capability wiring
  gateway-core/          shared gateway orchestration used by the server app
  qubit-dev/             developer UX, diagnostics, profiling, non-product helpers
```

## Package Responsibilities

| Package | Owns | Must Not Own |
| --- | --- | --- |
| `@qubit/core` | effect ADTs, query loop, provider-agnostic execution contracts | env loading, channel adapters, permission prompts, session persistence |
| `@qubit/config` | runtime config sources, model catalog, workspace resolution | query logic, tool execution |
| `@qubit/security` | permission decisions, policies, secret redaction, sandbox rules | provider routing, channel logic |
| `@qubit/runtime` | end-to-end orchestration path used by all surfaces | app bootstrapping, CLI presentation |
| `@qubit/sessions` | durable conversation storage and retrieval | embedding/vector memory |
| `@qubit/memory` | semantic recall, ANN indexes, encrypted sync payloads | transcript persistence rules |
| `@qubit/channels` | inbound/outbound channel translation | business logic, tool execution |
| `@qubit/plugins` | plugin SDK, manifests, activation lifecycle | provider-specific runtime behavior |
| `@qubit/qubit-dev` | developer-only commands, profiling, diagnostics | product runtime ownership |

## Shared-Folder Rules

1. Apps are thin entrypoints. They compose packages and ship UX, but do not own reusable runtime logic.
2. Shared runtime contracts live in packages, never in apps or source-compatibility shims.
3. New channel code lands in `packages/channels`, not in `packages/core` or `apps/gateway-server`.
4. New provider code lands in `packages/providers`, not in app entrypoints or plugin shims.
5. Session history and transcript search live in `packages/sessions`; semantic memory stays in `packages/memory`.
6. Permission, path, and secret-handling logic belong in `packages/security` and nowhere else.
7. `packages/openclaw` remains temporary. Any new first-party behavior must target Qubit-owned packages directly.
8. Do not mirror upstream folder trees inside Qubit-owned packages unless there is a strong runtime reason.
9. If multiple files are drifting into one catch-all module, split them by domain ownership before adding new features.

## Current To Target Moves

| Current Location | Target Location | Reason |
| --- | --- | --- |
| `packages/core` permission and policy helpers | `packages/security` | separate execution contracts from enforcement logic |
| env and workspace config logic in mixed packages | `packages/config` | one source of truth for runtime configuration |
| transcript/session logic spread across runtime and memory | `packages/sessions` | separate transcript durability from semantic memory |
| channel-specific behavior under mixed extension surfaces | `packages/channels` | isolate transport adapters from agent core |
| plugin manifests and activation wiring mixed with core surfaces | `packages/plugins` | harden extension boundary and simplify ownership |
| CLI and gateway imports into `@qubit/qubit-dev` internals | `packages/runtime` and `packages/gateway-core` | one execution spine for all surfaces |

## Migration Waves

### Wave 1: Boundary Extraction

- Stand up `@qubit/types`, `@qubit/config`, `@qubit/security`, `@qubit/sessions`, `@qubit/channels`, and `@qubit/plugins`.
- Stop adding new cross-cutting logic to `@qubit/core`.

### Wave 2: Runtime Spine

- Make `@qubit/runtime` the only orchestration path for request -> tools -> memory -> response.
- Move gateway-shared logic into `@qubit/gateway-core` and keep `apps/gateway-server` as boot code.

### Wave 3: Capability Relocation

- Move channel adapters into `@qubit/channels`.
- Move plugin SDK and activation logic into `@qubit/plugins`.
- Keep provider adapters and routing inside `@qubit/providers`.

### Wave 4: Surface Consolidation

- Reduce `@qubit/qubit-dev` to developer-only tooling.
- Make `apps/qubit-cli` consume the same runtime spine as the gateway.
- Keep the web UI as a surface over shared APIs instead of a parallel runtime.

### Wave 5: Compatibility Burn-Down

- Replace remaining `openclaw/plugin-sdk/*` imports with Qubit-owned SDK boundaries.
- Remove runtime dependence on source-shaped compatibility bridges after parity is verified.

## Definition Of Done

- CLI and gateway share one execution spine.
- No new runtime behavior lands in source-compatibility packages.
- `@qubit/core` is reduced to core contracts and orchestration primitives.
- Config, security, sessions, channels, and plugins are first-class buildable packages.
- The four-source parity matrix is satisfied with Qubit-owned implementations.
- `srcodes/` is needed only for traceability and reference, not execution.