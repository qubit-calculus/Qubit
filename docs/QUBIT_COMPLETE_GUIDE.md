# Qubit — The Complete Guide

> One runtime. Every channel. Self-improving intelligence.

**Version:** 0.1.0 | **Runtime:** Bun 1.3+ | **Language:** TypeScript | **Package Manager:** pnpm

---

## Table of Contents

1. [What Is Qubit](#1-what-is-qubit)
2. [System Architecture](#2-system-architecture)
3. [The Complete Request Flow](#3-the-complete-request-flow)
4. [Installation & Quick Start](#4-installation--quick-start)
5. [Configuration](#5-configuration)
6. [The Effect ADT — How Actions Work](#6-the-effect-adt--how-actions-work)
7. [QueryEngine — The Agent Brain](#7-queryengine--the-agent-brain)
8. [Tools — All 40+ Implementations](#8-tools--all-40-implementations)
9. [Skills — Reusable Knowledge](#9-skills--reusable-knowledge)
10. [LLM Providers & Model Routing](#10-llm-providers--model-routing)
11. [Multi-Channel Gateway](#11-multi-channel-gateway)
12. [Web Dashboard & API](#12-web-dashboard--api)
13. [Memory System](#13-memory-system)
14. [Ensemble Brain — Self-Improvement](#14-ensemble-brain--self-improvement)
15. [Security Model](#15-security-model)
16. [Licensing & Payments](#16-licensing--payments)
17. [Distribution & Updates](#17-distribution--updates)
18. [CLI Reference](#18-cli-reference)
19. [Adding New Skills](#19-adding-new-skills)
20. [Adding New Tools](#20-adding-new-tools)
21. [Adding New LLM Providers](#21-adding-new-llm-providers)
22. [Adding New Channels](#22-adding-new-channels)
23. [Development Guide](#23-development-guide)
24. [File & Directory Map](#24-file--directory-map)
25. [Troubleshooting](#25-troubleshooting)

---

## 1. What Is Qubit

Qubit is a commercial AI super-agent that combines four open-source projects into a single product:

| Source | What It Provides |
|--------|-----------------|
| **OpenClaw** | Gateway, plugin system, 93 extensions, sandbox, 100+ CLI commands |
| **Claude Code** | Tool framework, Effect ADT, QueryEngine, cost tracking, TUI |
| **Hermes Agent** | 50+ tools, 200+ skills, gateway adapters, session management |
| **Picoclaw** | 30+ LLM providers, model routing, web dashboard, auth system |

Plus Qubit-original systems not from any source:

- **Ensemble Brain** — self-improving Worker→Critic→Distiller pipeline
- **Self-Healing Skills** — auto-repair failed skills at runtime
- **Semantic Dependency Graphs** — file relationship analysis via LanceDB
- **E2EE Encrypted Sync** — AES-256-GCM zero-knowledge cloud memory
- **WASM Plugin Sandbox** — isolated third-party plugin execution
- **DRM Licensing** — JWT RS256 subscription verification
- **Arbiter** — 4-layer budget/latency governor

### Numbers

- **12,732** TypeScript files (8,297 source + 4,435 test)
- **130+** tools
- **200+** skills
- **30+** LLM providers
- **19+** messaging channels
- **458+** tests, **1,029+** assertions

---

## 2. System Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                      USER INTERFACES                          │
│                                                                │
│   CLI TUI          Web Dashboard       Messaging Channels      │
│   (React/Ink)      (React 19)          (Telegram, Discord...) │
│      │                  │                      │               │
│      ▼                  ▼                      ▼               │
│  ┌──────────────────────────────────────────────────────┐     │
│  │            GATEWAY SERVER (port 18789)                │     │
│  │     WebSocket + REST + 19 Channel Adapters            │     │
│  │     Dashboard API (port 18790)                        │     │
│  └────────────────────────┬─────────────────────────────┘     │
│                           │                                    │
│  ┌────────────────────────▼─────────────────────────────┐     │
│  │                   @qubit/core                         │     │
│  │                                                       │     │
│  │  QueryEngine ──► Effect ADT ──► CPS Interpreter       │     │
│  │       │              │               │                │     │
│  │  CostTracker    ToolRegistry    PermissionManager     │     │
│  └──────┬───────────────┬───────────────┬───────────────┘     │
│         │               │               │                      │
│  ┌──────▼──┐     ┌──────▼──┐     ┌──────▼──────┐              │
│  │@qubit/  │     │@qubit/  │     │  @qubit/    │              │
│  │providers│     │ memory  │     │  learning   │              │
│  │         │     │         │     │             │              │
│  │Anthropic│     │LanceDB  │     │Ensemble    │              │
│  │OpenAI   │     │ANN index│     │ Brain      │              │
│  │Google   │     │E2EE sync│     │Arbiter     │              │
│  │Ollama   │     │Sessions │     │Healer      │              │
│  │OpenRoute│     │Dep graph│     │Trajectory  │              │
│  └─────────┘     └─────────┘     └─────────────┘              │
│                                                                │
│  ┌──────────────────────────────────────────────────────┐     │
│  │                  @qubit/tools (130+)                   │     │
│  │                                                       │     │
│  │  Core: bash, read, write, edit, glob, grep, agent,    │     │
│  │        web_fetch, web_search, mcp, cron, skill, task  │     │
│  │                                                       │     │
│  │  Hermes: browser, execute_code, vision, delegation,   │     │
│  │          tts, image_gen, home_assistant, memory, todo  │     │
│  │                                                       │     │
│  │  Picoclaw: tokenizer, identity, health, heartbeat,    │     │
│  │            auth, credential, updater                   │     │
│  └──────────────────────────────────────────────────────┘     │
└──────────────────────────────────────────────────────────────┘
```

### Dependency Rule

Lower layers never import higher layers. No circular imports.

```
@qubit/core          ← Foundation (zero dependencies on other @qubit packages)
    ↑
@qubit/providers     ← Depends on core types only
@qubit/memory        ← Depends on core types only
    ↑
@qubit/learning      ← Depends on core + memory
@qubit/tools         ← Depends on core + memory
    ↑
apps/gateway-server  ← Depends on everything
apps/qubit-cli       ← Depends on everything
apps/web-ui          ← Standalone React app, talks to dashboard API
```

---

## 3. The Complete Request Flow

This is **exactly** what happens when a user sends a message, end to end.

### Step 1: Message Arrives

```
User types "Find all TODO comments in my codebase"
    │
    ├── CLI: stdin → React/Ink component → QueryEngine.run()
    ├── Telegram: Bot API webhook → GatewayRunner → QueryEngine.run()
    ├── Discord: Gateway WebSocket → GatewayRunner → QueryEngine.run()
    └── Web Dashboard: REST API → (not direct agent, management only)
```

### Step 2: License Gate (CLI boot only)

```typescript
// apps/qubit-cli/src/index.ts
const gate = new LicenseGate({ publicKey, issuer: 'qubit.sh', audience: 'qubit-cli' })
const state = await gate.enforce()
// state.mode = 'full' | 'read-only' | 'blocked'
// If 'blocked' → exit(1)
// If 'read-only' → disable write tools
```

### Step 3: Arbiter Evaluates Budget

```typescript
// packages/learning/src/arbiter.ts
const decision = arbiter.evaluate({
  tokensUsed: { input: 50000, output: 12000 },
  tokenBudget: { input: 200000, output: 50000 },
  avgLatencyMs: 2300,
  turnCount: 5,
  userRequestedDeepThinking: false,
})
// decision.maxLayer = 3 (all features enabled)
// decision.budgetRemaining = 0.75 (75% left)
```

**Layer System:**

| Layer | What's Enabled | Budget Gate |
|-------|---------------|-------------|
| **0** | bash, file read/write, glob, grep | Always on |
| **1** | skills, web_search, mcp, sessions | Budget > 5% |
| **2** | agent spawning, cron, task | Budget > 15% |
| **3** | Ensemble Brain, learning loop, context compression | Budget > 30% AND latency < 15s AND turns < 50 |

### Step 4: Model Router Selects LLM

```typescript
// packages/providers/src/router.ts
const model = router.route({
  query: "Find all TODO comments in my codebase",
  hasImages: false,
  estimatedTokens: 500,
})
// Routing rules (in priority order):
// 1. Explicit user override (--model flag)
// 2. Vision requirement (images → claude-sonnet-4-6)
// 3. Keyword matching ("code", "debug" → claude-sonnet-4-6)
// 4. Token threshold (>4000 tokens → claude-opus-4-6)
// 5. Default fallback (claude-sonnet-4-6)
```

### Step 5: QueryEngine Runs the Agent Loop

```typescript
// packages/core/src/query-engine.ts — Simplified
async *run(options, context) {
  for (let round = 0; round < 20; round++) {        // Max 20 tool-call rounds
    // Stream LLM response (with retry: 3 attempts, exponential backoff)
    for await (const chunk of provider.query(options)) {
      if (chunk.type === 'text')     yield chunk      // Stream tokens to UI
      if (chunk.type === 'tool_use') pendingCalls.push(chunk)
      if (chunk.type === 'usage')    costTracker.record(chunk.data, model)
    }

    if (pendingCalls.length === 0) { yield { type: 'done' }; return }

    // Execute each tool call
    for (const call of pendingCalls) {
      const tool = tools.get(call.name)              // Lookup in ToolRegistry
      const permission = await permissions.check(call.name, context)
      if (!permission.granted) { /* skip */ continue }
      const input = tool.inputSchema.parse(JSON.parse(call.inputJson))
      const result = await tool.execute(input, context)
      toolResults.push({ tool_use_id: call.id, content: result.content })
    }

    // Append results to conversation, continue loop
    options.messages.push(assistantMsg, ...toolResults)
  }
}
```

### Step 6: Tool Execution

The LLM decides to call the `grep` tool:

```typescript
// LLM output: { type: 'tool_use', name: 'grep', input: '{"pattern":"TODO","path":"."}' }

// packages/tools/src/grep.ts
async execute(input, context) {
  // Builds: rg --no-heading -n "TODO" "." --max-count 100
  const { stdout } = await workerPool.exec(command, { cwd: context.workspaceRoot })
  return this.ok(stdout)  // { content: [{ type: 'text', text: stdout }] }
}
```

### Step 7: Ensemble Brain Observes (Layer 3 only)

```typescript
// packages/learning/src/index.ts
if (arbiter.maxLayer >= 3) {
  const trace = await learningEngine.observe(sessionId, workerOutput, taskDescription, arbiterState)
  // 1. Critic (independent model) evaluates quality
  //    → CriticVerdict { pass: true, confidence: 0.92, reasoning: "..." }
  // 2. Distiller extracts reusable Skill
  //    → Skill { name: "find_code_patterns", code: "...", inputSchema: {...} }
  // 3. SkillManager stores in LanceDB with embeddings
}
```

### Step 8: Response Delivered

```
QueryEngine yields { type: 'done' }
    │
    ├── CLI: React/Ink renders final text
    ├── Telegram: Bot API sendMessage()
    ├── Discord: channel.send()
    └── Trajectory saved to ~/.qubit/sessions/trajectory_samples.jsonl
```

### Complete Data Flow Diagram

```
User Message
    │
    ▼
┌─ License Gate ─┐    ┌─ Arbiter ────────┐    ┌─ Model Router ──┐
│ JWT verify     │───▶│ Budget check     │───▶│ Rule matching   │
│ Grace period   │    │ Layer decision   │    │ Provider select │
└────────────────┘    └──────────────────┘    └────────┬────────┘
                                                       │
                                              ┌────────▼────────┐
                                              │  QueryEngine    │
                                              │  (max 20 rounds)│
                                              └────────┬────────┘
                                                       │
                      ┌────────────────────────────────┼──────────────────┐
                      ▼                                ▼                  ▼
               ┌─ LLM Call ──┐              ┌─ Tool Execute ─┐   ┌─ Ensemble ──┐
               │ Anthropic   │              │ ToolRegistry   │   │ Critic     │
               │ OpenAI      │              │ Permission     │   │ Distiller  │
               │ Google      │              │ Zod validate   │   │ SkillMgr   │
               │ Ollama      │              │ WorkerPool     │   │ LanceDB    │
               └─────────────┘              └────────────────┘   └────────────┘
                      │                                │                  │
                      ▼                                ▼                  ▼
               ┌─ Stream ────┐              ┌─ Results ──────┐   ┌─ Skill ────┐
               │ text deltas │              │ tool_result    │   │ Stored for │
               │ usage stats │              │ append to msgs │   │ future use │
               │ cost track  │              │ continue loop  │   │ in LanceDB │
               └─────────────┘              └────────────────┘   └────────────┘
```

---

## 4. Installation & Quick Start

### Prerequisites

- **Bun** v1.3+ — `curl -fsSL https://bun.sh/install | bash`
- **pnpm** v9+ — `npm install -g pnpm`

### Install

```bash
git clone <repo-url> qubit && cd qubit
pnpm install          # Bootstrap all workspace packages
bun run build         # Compile TypeScript
```

### Run

```bash
# Interactive CLI agent
bun run agent

# Multi-channel gateway (Telegram, Discord, Slack, etc.)
bun run gateway

# Web dashboard (management UI)
cd apps/web-ui && bun run dev    # Frontend at http://localhost:5173
```

### Test

```bash
bun run test                     # All packages
bun test packages/learning/      # Single package
bun test packages/memory/src/dep-graph.test.ts  # Single file
```

### Lint

```bash
bun run lint                     # oxlint (Rust-based, fast)
```

---

## 5. Configuration

### Config File: `~/.qubit/config.json`

```json
{
  "agents": {
    "defaults": {
      "model": "claude-sonnet"
    }
  },
  "model_list": [
    {
      "model_name": "claude-sonnet",
      "model": "claude-sonnet-4-6",
      "api_key": "sk-ant-api03-...",
      "enabled": true
    },
    {
      "model_name": "gpt-4o",
      "model": "gpt-4o",
      "api_key": "sk-...",
      "api_base": "https://api.openai.com/v1",
      "enabled": true
    },
    {
      "model_name": "local-llama",
      "model": "llama3.3:70b",
      "api_base": "http://localhost:11434/v1",
      "enabled": true
    }
  ],
  "channels": {
    "telegram": {
      "token": "1234567890:ABCdef...",
      "enabled": true,
      "allowed_users": [123456789]
    },
    "discord": {
      "token": "MTI...",
      "guild_id": "1234567890",
      "enabled": true
    },
    "slack": {
      "bot_token": "xoxb-...",
      "app_token": "xapp-...",
      "enabled": true
    }
  },
  "tools": {
    "exec": {
      "allow_remote": false
    }
  }
}
```

### Environment Variables

All use the `QUBIT_` prefix:

| Variable | Description | Default |
|----------|-------------|---------|
| `QUBIT_MODEL` | Default LLM model ID | `claude-sonnet-4-6` |
| `QUBIT_API_KEY` | Default API key | — |
| `QUBIT_DATA_DIR` | Data directory | `~/.qubit/` |
| `QUBIT_CONFIG_PATH` | Config file path | `~/.qubit/config.json` |
| `QUBIT_GATEWAY_PORT` | Gateway WebSocket port | `18789` |
| `QUBIT_DASHBOARD_PORT` | Dashboard API port | `18790` |
| `QUBIT_DASHBOARD_TOKEN` | Dashboard auth token | — |
| `QUBIT_LICENSE_KEY` | License JWT (override) | — |
| `QUBIT_LOG_LEVEL` | Logging level | `info` |
| `QUBIT_DISABLE_OTA` | Disable auto-update | `false` |
| `QUBIT_MANAGED` | Package manager (homebrew, apt) | — |
| `QUBIT_SSH_KEY_PATH` | SSH key for credential encryption | — |
| `BRAVE_API_KEY` | Brave Search API key | — |
| `TAVILY_API_KEY` | Tavily Search API key | — |
| `SERPER_API_KEY` | Serper Search API key | — |
| `SEARXNG_URL` | SearXNG instance URL | — |

### Storage Locations

| Path | Purpose | Permissions |
|------|---------|-------------|
| `~/.qubit/` | Main data directory | 0755 |
| `~/.qubit/config.json` | Configuration | 0644 |
| `~/.qubit/license.json` | Cached license JWT | 0600 |
| `~/.qubit/credentials.json` | OAuth credentials | 0600 |
| `~/.qubit/auth.json` | Auth store (PKCE tokens) | 0600 |
| `~/.qubit/ota-state.json` | Update check state | 0600 |
| `~/.qubit/sessions.db` | SQLite session database | 0644 |
| `~/.qubit/memory/lancedb_store/` | LanceDB vector database | 0755 |
| `~/.qubit/memories/MEMORY.md` | Agent memory (2200 char max) | 0644 |
| `~/.qubit/memories/USER.md` | User preferences (1375 char max) | 0644 |
| `~/.qubit/skills/*/SKILL.md` | Installed skills | 0644 |
| `~/.qubit/sessions/*.jsonl` | Trajectory recordings | 0644 |

---

## 6. The Effect ADT — How Actions Work

Every agent action in Qubit is a **typed algebraic data type** (ADT). Business logic produces effects; the interpreter executes them. No side effects in business logic.

### The 10 Effect Variants

```typescript
// packages/core/src/effect.ts
type TypedEffect =
  | { type: 'EmitTokens'; delta: string }                    // Stream text to user
  | { type: 'CallTool'; id: string; name: string;            // Request tool execution
      input: Record<string, unknown> }
  | { type: 'Log'; level: 'info'|'warn'|'error';             // Structured logging
      message: string }
  | { type: 'UpdateMemory'; context: string }                 // LanceDB vector store hook
  | { type: 'Usage'; stats: UsageStats }                      // Token consumption tracking
  | { type: 'WaitForResult' }                                 // Suspend for tool result
  | { type: 'Done' }                                          // Query complete
  | { type: 'Error'; message: string; retryable: boolean }    // Failure with retry flag
  | { type: 'CallCritic'; traceId: string;                    // Ensemble: verify output
      workerOutput: string; criticModelId?: string }
  | { type: 'CallDistiller'; traceId: string;                 // Ensemble: extract skill
      workerOutput: string; criticVerdict: unknown }
```

### Why This Matters

The CPS interpreter (`packages/core/src/interpreter.ts`) handles all I/O:

```typescript
class EffectInterpreter {
  async *executeStream(effects, context) {
    for await (const effect of effects) {
      yield effect                           // Forward to UI
      if (effect.type === 'CallTool') {
        const tool = this.tools.get(effect.name)
        const input = tool.inputSchema.parse(effect.input)
        const result = await tool.execute(input, context)
        effects.next([result])               // Resume generator with result
      }
    }
  }
}
```

This means:
- **Testable** — mock the interpreter, test business logic in isolation
- **Swappable** — change providers without touching business logic
- **Traceable** — every effect is a typed record you can log/audit

---

## 7. QueryEngine — The Agent Brain

The QueryEngine is the core agent loop. It streams from an LLM, executes tools, and loops until done.

```typescript
// packages/core/src/query-engine.ts
class QueryEngine {
  provider: ProviderAdapter          // Anthropic, OpenAI, Google, etc.
  tools: ToolRegistry                // 40+ registered tools
  permissions: PermissionManager     // Approve/deny tool calls
  costTracker: CostTracker           // Token usage & USD costs
  maxRetries: number = 3             // Retry on transient errors
  maxToolCallRounds: number = 20     // Prevent infinite loops
}
```

### The Loop (simplified)

```
Round 1:
  LLM → "I'll search for TODO comments" + CallTool(grep, {pattern: "TODO"})
  Execute grep → results
  Append results to messages

Round 2:
  LLM → "Found 47 TODOs. Here's a summary: ..." + Done
  Return to user
```

### Cost Tracking

Every LLM call records token usage:

```typescript
// packages/core/src/cost-tracker.ts
class CostTracker {
  record(usage: UsageStats, model: ModelInfo) {
    const inputCost  = usage.inputTokens * model.costPerInputToken
    const outputCost = usage.outputTokens * model.costPerOutputToken
    const cacheCost  = (usage.cacheReadTokens ?? 0) * model.costPerInputToken * 0.1
                     + (usage.cacheWriteTokens ?? 0) * model.costPerInputToken * 1.25
    // Cache reads = 10% of input cost (cheap)
    // Cache writes = 125% of input cost (first-time caching)
  }

  get summary(): string  // "15,230 tokens (↑12,100 ↓3,130) · $0.042"
}
```

### Permission System

```typescript
// packages/core/src/permission.ts
type PermissionMode = 'default' | 'auto' | 'bypassPermissions' | 'plan'

class PermissionManager {
  check(toolName, context, promptUser?) {
    // 1. Hard deny if in denylist
    // 2. Hard allow if in allowlist or mode='bypassPermissions'
    // 3. Auto allow if mode='auto'
    // 4. Deny writes if mode='plan' (read-only)
    // 5. Prompt user if mode='default'
  }
}

// Default allowlist (auto-approved): bash, read, glob, grep, web_fetch, web_search
```

---

## 8. Tools — All 40+ Implementations

### Tool Interface

Every tool extends `BaseTool`:

```typescript
// packages/core/src/tool.ts
abstract class BaseTool<TSchema extends z.ZodTypeAny> {
  abstract name: string
  abstract description: string
  abstract inputSchema: TSchema          // Zod schema
  abstract permission: PermissionMode
  readonly?: boolean = false
  batchable?: boolean = false

  abstract execute(input, context): Promise<ToolResult>

  protected ok(text: string): ToolResult   // Success response
  protected err(message: string): ToolResult  // Error response
}
```

### Core Tools (17)

| Tool | Input Schema | Permission | Description |
|------|-------------|------------|-------------|
| **bash** | `{ command, timeout?, cwd? }` | default | Shell execution via WorkerPool (4 workers, 120s timeout) |
| **read** | `{ path, startLine?, endLine? }` | default (readonly) | File read with line ranges, binary detection (5MB max) |
| **write** | `{ path, content }` | default | Create/overwrite file, recursive mkdir |
| **edit** | `{ path, oldString, newString }` | default | Atomic string replacement (must match exactly once) |
| **glob** | `{ pattern, cwd?, maxResults? }` | default (readonly) | File search via globby (ignores node_modules, .git, dist) |
| **grep** | `{ pattern, path?, filePattern?, caseInsensitive?, contextLines?, maxResults? }` | default (readonly) | Ripgrep text search (falls back to grep) |
| **web_fetch** | `{ url, maxLength? }` | default (readonly) | Fetch URL, strip HTML, plain text (50K char default) |
| **web_search** | `{ query, count?, engine? }` | default (readonly) | Multi-engine: Brave → Tavily → Serper → SearXNG |
| **agent** | `{ prompt, description, model?, allowedTools? }` | default | Spawn sub-agent (max depth=2, max concurrent=3) |
| **mcp** | `{ server_name, tool_name, arguments? }` | default | Model Context Protocol client (stdio/SSE/HTTP transport) |
| **skill** | `{ action, name?, query? }` | default (readonly) | Discover/view/search skills from ~/.qubit/skills |
| **cron** | `{ action, job_id?, prompt?, schedule?, ... }` | default | Scheduled tasks with prompt injection scanning |
| **task** | `{ action, id?, subject?, ... }` | default | In-memory task management (create/get/list/update/stop) |
| **sessions** | `{ action, query?, limit?, role_filter? }` | auto (readonly) | SQLite FTS5 session search |
| **sleep** | `{ duration, reason? }` | auto (readonly) | Async sleep with AbortSignal (max 3600s) |
| **synthetic_output** | `{ format, content, label?, metadata? }` | auto (readonly) | Structured output (text/json/markdown/csv/html) |
| **registry** | `{ action, name?, query?, show_disabled? }` | default (readonly) | Runtime tool enable/disable/inspect |

### Hermes Tools (10+)

| Tool | Input Schema | Description |
|------|-------------|-------------|
| **browser** | `{ action, url?, selector?, text?, direction? }` | Browser automation with accessibility tree snapshots |
| **execute_code** | `{ code, language?, timeout?, workdir? }` | Sandboxed code execution (Python/JS/TS, 5min timeout) |
| **vision_analyze** | `{ image_url, question, model? }` | Image analysis with SSRF protection + magic byte detection |
| **delegate_task** | `{ goal?, context?, toolsets?, tasks? }` | Parallel sub-agent delegation (max 3 concurrent) |
| **text_to_speech** | `{ text, provider?, voice?, format? }` | TTS via Edge/ElevenLabs/OpenAI/MiniMax |
| **image_generate** | `{ prompt, aspect_ratio?, num_images?, upscale? }` | AI image generation |
| **home_assistant** | `{ action, entity_id?, domain?, service? }` | Smart home control (blocked: shell_command, python_script) |
| **todo** | `{ todos?, merge? }` | Per-session todo list (persists across context compression) |
| **memory** | `{ action, target, content?, substring? }` | Declarative knowledge store with threat scanning |

### Picoclaw Modules (7)

| Module | Purpose |
|--------|---------|
| **tokenizer** | Token estimation: `charsToTokens(chars) = (chars * 2) / 5` |
| **identity** | Multi-platform user identity: `canonicalId("telegram", "12345")` |
| **health** | K8s readiness/liveness probes (`/health`, `/ready`) |
| **heartbeat** | Long-running task keepalive monitoring |
| **auth** | OAuth PKCE + device code flow + token refresh |
| **credential** | AES-256-GCM encrypted credential storage (HKDF-SHA256 key derivation) |
| **updater** | Self-update from GitHub releases with SHA256 verification |

### WorkerPool

Bash and grep share a worker pool for shell commands:

```typescript
// packages/tools/src/worker-pool.ts
class WorkerPool {
  maxWorkers: 4
  idleTimeoutMs: 60_000
  hardTimeoutMs: 120_000
  // Each exec() spawns fresh `sh -c <command>` process
  // Killed after timeout or idle period
}
```

---

## 9. Skills — Reusable Knowledge

Skills are markdown files with YAML frontmatter that teach the agent domain-specific knowledge.

### SKILL.md Format

```markdown
---
name: github-pr-review
description: Review pull requests for code quality and security
emoji: "🔍"
metadata:
  openclaw:
    primaryEnv: GITHUB_TOKEN
    requires:
      env: ["GITHUB_TOKEN"]
      bins: ["gh"]
---

## Instructions

When reviewing a PR:
1. Check for security vulnerabilities (OWASP Top 10)
2. Verify test coverage for changed files
3. Check for breaking API changes
...
```

### Skill Discovery

The `SkillRegistry` scans three directories:

```
~/.qubit/workspace/skills/    ← Project-specific skills
~/.qubit/skills/              ← User-installed skills
~/.agents/skills/             ← Global agent skills
```

Both flat and nested layouts are supported:

```
# Flat (OpenClaw style)
skills/github-pr/SKILL.md

# Nested (Hermes style)
skills/development/tdd/SKILL.md
skills/development/debugging/SKILL.md
```

### SkillRegistry API

```typescript
// packages/skills/src/index.ts
class SkillRegistry {
  loadFrom(...dirs: string[]): number              // Load skills from directories
  get(id: string): SkillEntry | undefined          // Get by directory name
  list(): string[]                                  // List all skill IDs
  search(query: string): SkillEntry[]              // Fuzzy search name/description
  listByCategory(): Map<string, SkillEntry[]>      // Group by parent directory
  checkRequirements(id: string): { available, missing } // Check env vars + bins
}
```

### Installed Skill Categories (200+)

| Category | Count | Examples |
|----------|-------|---------|
| Software Development | 30+ | TDD, debugging, code review, refactoring |
| GitHub | 15+ | PR workflow, issue management, auth |
| Productivity | 20+ | Google Workspace, Linear, Notion, OCR |
| Research | 10+ | ArXiv, paper analysis, prediction markets |
| AI Agents | 8+ | Multi-agent orchestration |
| Media | 12+ | GIF search, music, YouTube, audio/video |
| DevOps | 10+ | Docker, webhook subscriptions |
| Data Science | 6+ | Jupyter, data analysis |
| MLOps | 8+ | HuggingFace, model training, vector DBs |
| Smart Home | 4+ | Home Assistant integration |
| Red Team | 5+ | Security testing |

---

## 10. LLM Providers & Model Routing

### Provider Architecture

All providers implement the `ProviderAdapter` interface:

```typescript
interface ProviderAdapter {
  name: string
  query(options: QueryOptions): AsyncGenerator<StreamChunk>
  close(): Promise<void>
}

type StreamChunk =
  | { type: 'text'; delta: string }       // Streamed text
  | { type: 'tool_use'; id: string;       // Tool call request
      name: string; inputJson: string }
  | { type: 'usage'; data: UsageStats }   // Token counts
  | { type: 'done' }                      // Stream complete
  | { type: 'error'; message: string;     // Error
      retryable: boolean }
```

### Built-In Providers

| Provider | Implementation | API Endpoint | Auth | Notes |
|----------|---------------|--------------|------|-------|
| **Anthropic** | Native SSE | `api.anthropic.com/v1/messages` | `x-api-key` header | HTTP/2, connection pooling (4 connections) |
| **OpenAI** | Native SSE | `api.openai.com/v1/chat/completions` | `Bearer` token | Multi-tool streaming with index buffering |
| **Google** | Via OpenAI adapter | `generativelanguage.googleapis.com/v1beta/openai` | `Bearer` token | Gemini uses OpenAI-compatible API |
| **Ollama** | Via OpenAI adapter | `localhost:11434/v1` | None | Local models, no auth needed |
| **OpenRouter** | Via OpenAI adapter | `openrouter.ai/api/v1` | `Bearer` token | 200+ models aggregated |

Any OpenAI-compatible provider works automatically: DeepSeek, Mistral, Together AI, Fireworks, vLLM, sglang.

### Connection Pooling

All providers use undici connection pools:

```typescript
new Pool(apiBase, {
  pipelining: 1,
  connections: 4,
  keepAliveTimeout: 60_000,
  keepAliveMaxTimeout: 120_000,
  allowH2: true,  // HTTP/2
})
```

### Model Registry (Built-In Models)

```typescript
// packages/providers/src/registry.ts
// Anthropic
{ id: 'claude-opus-4-6',   contextWindow: 200_000, maxOutput: 32_768,
  costPerInputToken: 0.000015, costPerOutputToken: 0.000075 }
{ id: 'claude-sonnet-4-6', contextWindow: 200_000, maxOutput: 32_768,
  costPerInputToken: 0.000003, costPerOutputToken: 0.000015 }
{ id: 'claude-haiku-4-6',  contextWindow: 200_000, maxOutput: 16_384,
  costPerInputToken: 0.00000025 }

// OpenAI
{ id: 'gpt-5.4', contextWindow: 512_000, maxOutput: 32_768 }
{ id: 'gpt-4o',  contextWindow: 128_000, maxOutput: 16_384 }
{ id: 'o3',      contextWindow: 200_000, maxOutput: 100_000 }

// Google
{ id: 'gemini-3-flash',  contextWindow: 1_000_000, maxOutput: 8_192 }
{ id: 'gemini-2.5-pro',  contextWindow: 2_000_000, maxOutput: 65_536 }
```

### Model Router

The `ModelRouter` selects the best model based on the request:

```typescript
// packages/providers/src/router.ts
class ModelRouter {
  route(req: RoutingRequest): ModelInfo {
    // Priority order:
    // 1. Explicit override (user passed --model)
    // 2. Vision (has images → claude-sonnet-4-6)
    // 3. Keyword match ("code", "debug" → claude-sonnet-4-6)
    // 4. Token threshold (>4000 tokens → claude-opus-4-6)
    // 5. Simple queries ("what is", "define" → claude-haiku-4-6)
    // 6. Default fallback
  }
}
```

---

## 11. Multi-Channel Gateway

The gateway routes messages between 19+ messaging platforms and the Qubit agent.

### Supported Channels

| Channel | Protocol | Key Features |
|---------|----------|-------------|
| **Telegram** | Bot API | Markdown, inline keyboards, file sharing |
| **Discord** | Gateway WebSocket | Embeds, slash commands, voice |
| **Slack** | Events API | Threading, reactions, slash commands |
| **WhatsApp** | Cloud API | Media, quick replies |
| **Signal** | Signal CLI | End-to-end encrypted |
| **Matrix** | Client-Server API | Federation, E2EE |
| **Mattermost** | REST API | Threading, file upload |
| **DingTalk** | Robot API | Action cards, group chat |
| **Feishu/Lark** | Bot API | Card messages, token refresh |
| **WeCom** | Enterprise API | Async responses, media |
| **WeChat** | Official API | Media downloads |
| **Email** | IMAP/SMTP | Attachments, HTML |
| **SMS** | Twilio/API | Text messages |
| **Webhook** | HTTP POST | Generic integration |
| **IRC** | IRC protocol | Channel history |
| **Pico** | WebSocket | Internal direct protocol |
| **Home Assistant** | REST + WS | Device control |

### Gateway Boot Sequence

```typescript
// apps/gateway-server/src/index.ts
class QubitGateway {
  async boot() {
    // 1. Create ToolRegistry, register 15+ tools
    tools.register(new BashTool())
    tools.register(new GrepTool())
    tools.register(new FileReadTool())
    // ... 12 more tools

    // 2. Initialize memory subsystems
    const memory = new MemoryEngine()
    const sessionDb = new SessionDB(dataDir + '/sessions.db')
    const memoryStore = new MemoryStore({ basePath: dataDir })
    const skillManager = new SkillManager(memory)
    const arbiter = new Arbiter()

    // 3. Boot GatewayRunner with platform configs
    const runner = new GatewayRunner({
      tools, memory, sessionDb, arbiter,
      platforms: ['telegram', 'discord', 'slack', /* ... */]
    })

    // 4. Start WebSocket server on port 18789
    Bun.serve({ port: 18789, fetch: runner.handleRequest })
  }
}
```

### How a Message Flows Through the Gateway

```
Telegram sends webhook POST to gateway:18789/telegram
    │
    ▼
GatewayRunner.handleRequest()
    │ Identifies platform from URL path
    │ Parses platform-specific message format
    │ Extracts: userId, chatId, text, attachments
    │
    ▼
Identity Resolution
    │ canonicalId("telegram", "123456")  →  "telegram:123456"
    │ matchAllowed(sender, config.allowed_users)
    │
    ▼
Session Resolution
    │ SessionDB.findOrCreate(canonicalId)
    │ Restore conversation history
    │
    ▼
QueryEngine.run(messages, context)
    │ (Full agent loop as described in Section 3)
    │
    ▼
Platform Delivery
    │ Format response for platform (markdown → Telegram format)
    │ Send via Bot API / WebSocket / SMTP
```

---

## 12. Web Dashboard & API

### Architecture

| Component | Port | Technology |
|-----------|------|------------|
| Backend API | 18790 | `Bun.serve()` with handler routing |
| Frontend | 5173 (dev) | React 19 + TanStack Router + Tailwind + Jotai |

### Authentication

HMAC-SHA256 cookie-based auth with Bearer token fallback:

```
1. Set QUBIT_DASHBOARD_TOKEN=your-secret
2. POST /api/auth/login { token: "your-secret" }
3. Server sets HttpOnly cookie (7-day expiry, SameSite=Lax)
4. All subsequent requests authenticated via cookie or Authorization: Bearer header
```

### Complete API Reference (30+ endpoints)

#### Configuration
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/config` | Get full config |
| PUT | `/api/config` | Replace entire config |
| PATCH | `/api/config` | Merge-patch config |

#### Models
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/models` | List all LLM models |
| POST | `/api/models` | Add a model |
| PUT | `/api/models/:index` | Update model by index |
| DELETE | `/api/models/:index` | Delete model by index |
| POST | `/api/models/default` | Set default model |

#### Channels
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/channels/catalog` | List 15 supported channels |
| GET | `/api/channels/:name/config` | Get channel configuration |
| PUT | `/api/channels/:name/config` | Update channel configuration |

#### Gateway Process
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/gateway/status` | Current state (running/stopped/error) |
| POST | `/api/gateway/start` | Start gateway subprocess |
| POST | `/api/gateway/stop` | Stop gateway subprocess |
| POST | `/api/gateway/restart` | Restart gateway |
| GET | `/api/gateway/logs` | Get log lines (query: offset, run_id) |
| POST | `/api/gateway/logs/clear` | Clear log buffer |

#### Sessions
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/sessions` | List sessions (query: offset, limit) |
| GET | `/api/sessions/:id` | Get session with messages |
| DELETE | `/api/sessions/:id` | Delete session |

#### OAuth
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/oauth/providers` | List providers (OpenAI, Anthropic, Google) |
| POST | `/api/oauth/login` | Start auth flow `{ provider, method, token? }` |
| GET | `/api/oauth/flows/:id` | Get flow state |
| POST | `/api/oauth/flows/:id/poll` | Poll device code |
| POST | `/api/oauth/logout` | Revoke credential |

#### Skills
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/skills` | List installed skills |
| GET | `/api/skills/:name` | Get skill detail + SKILL.md |
| GET | `/api/skills/search` | Search skills (query: q, limit, offset) |
| POST | `/api/skills/install` | Install skill (writes SKILL.md) |
| POST | `/api/skills/:name/uninstall` | Delete skill directory |

#### Tools
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/tools` | List tools by category |
| PUT | `/api/tools/:name/state` | Enable/disable tool |

#### System
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/system/version` | `{ version, git_commit, build_time, runtime }` |
| GET | `/api/system/autostart` | Auto-start configuration |
| PUT | `/api/system/autostart` | Update auto-start |
| GET | `/api/system/launcher-config` | `{ port, public, allowed_cidrs, launcher_token }` |
| PUT | `/api/system/launcher-config` | Update launcher config |

### Frontend Pages

| Page | Route | Description |
|------|-------|-------------|
| Dashboard | `/` | Gateway status, system info, recent sessions |
| Models | `/models` | Add/edit/delete LLM models, set default |
| Channels | `/channels` | Configure 15 messaging platforms |
| Credentials | `/credentials` | OAuth token management |
| Skills | `/agent/skills` | Install/uninstall skills |
| Tools | `/agent/tools` | Enable/disable tools by category |
| Logs | `/logs` | Live gateway log viewer (2s poll) |
| Config | `/config` | System settings |
| Raw Config | `/config/raw` | Direct JSON editor |
| Login | `/launcher-login` | Dashboard token authentication |

### State Management

```typescript
// apps/web-ui/src/store/gateway.ts — Jotai atom
const gatewayAtom = atom({
  status: 'unknown', // 'running' | 'starting' | 'stopping' | 'stopped' | 'error'
  canStart: false,
  restartRequired: false,
})
// Polled every 2000ms via startGatewayPolling()
```

---

## 13. Memory System

### LanceDB Vector Store

```typescript
// packages/memory/src/index.ts
class MemoryEngine {
  // Config
  tableName: 'memories'
  ivfPartitions: 256        // IVF index partitions
  pqSubvectors: 96          // Product quantization sub-vectors
  nprobes: 20               // Search probes (accuracy vs speed)
  refineFactor: 10           // Post-ANN refinement

  // Location: ~/.qubit/memory/lancedb_store/

  async storeMemory(content, opts?) → string (id)
    // 1. Generate embedding vector via EmbeddingCache
    // 2. Create MemoryRecord with uuid4 id
    // 3. Insert into LanceDB table
    // 4. Auto-build ANN index at 1K and 10K records

  async search(query, limit=5) → SearchResult[]
    // 1. Embed query string
    // 2. ANN search (sub-millisecond on millions of records)
    // 3. Return results with L2 distance scores

  async buildANNIndex()
    // IVF_PQ index:
    //   partitions = min(256, sqrt(recordCount))
    //   sub_vectors = 96
}
```

### Embedding Cache

Content-hash deduplication avoids redundant embedding calls:

```typescript
// packages/memory/src/embedding-cache.ts
class EmbeddingCache {
  hashContent(content) → SHA-256 hash
  getOrCompute(content) → cached or freshly generated embedding
  enqueue(content, path) → queue for background batch processing
  startBackgroundProcessing(intervalMs = 5000) → flush pending every 5s

  // Stats: { size: 1250, hits: 890, misses: 360 }
}
```

### Session Database

SQLite with FTS5 full-text search:

```typescript
// packages/memory/src/session-db.ts
class SessionDB {
  // Tables: sessions, messages, messages_fts (FTS5 virtual)
  // WAL mode for concurrent reads
  // Write retry with jitter: 20-150ms, max 15 retries
  // Checkpoint every 50 writes

  // SessionRecord tracks:
  //   source (cli/telegram/discord), model, token counts,
  //   estimated_cost_usd, billing_provider, message_count
}
```

### Semantic Dependency Graphs

File relationships tracked through import analysis:

```typescript
// packages/memory/src/dep-graph.ts
class DependencyGraph {
  addFile(path, content, edges[])   // Store file + import edges
  getDependencies(path)             // What does this file import?
  getDependents(path)               // What imports this file?
  findPath(from, to, maxDepth)      // BFS shortest path
  relate(fileX, fileY)              // { path, distance, sharedDeps, similarity }
}

// packages/memory/src/import-parser.ts
parseImports(filePath, content, workspaceRoot) → ImportEdge[]
  // Detects: import {}, import default, require(), export from
  // Resolves: .ts, .tsx, .js, .mjs, /index.ts, /index.js
```

### Dependency Watcher

Incremental filesystem watcher keeps the graph up to date:

```typescript
// packages/memory/src/dep-watcher.ts
class DependencyWatcher {
  // DEBOUNCE_MS = 100
  // MAX_FILE_SIZE = 1MB
  // IGNORE_DIRS = ['node_modules', '.git', 'dist', '.planning', '.qubit']
  // VALID_EXTS = ['.ts', '.tsx', '.js', '.mjs']

  indexWorkspace() → { filesIndexed, edgesCreated }
  // Yields every 50 files to avoid blocking main thread
}
```

### Background Synthesis

Pre-indexes files during idle CPU:

```typescript
// packages/memory/src/bg-worker.ts
class BackgroundSynthesizer {
  BATCH_SIZE: 10              // Files per iteration
  YIELD_MS: 50                // Max batch duration before yielding
  BASE_DELAY_MS: 100          // Min delay between batches
  DEEP_IDLE_MS: 5000          // Max delay (deep idle)
  MAX_CONTENT: 2000           // Chars per file for embedding

  // Adaptive pacing: backs off if batch > 50ms, resumes when idle
  // Invalidates cache on file changes
}
```

### E2EE Encrypted Sync

Zero-knowledge sync — server never sees your data:

```typescript
// Key derivation: BIP39 mnemonic → PBKDF2 (100K iterations, SHA-256) → AES-256-GCM key
// packages/memory/src/key-derivation.ts
generateMnemonic() → "word1 word2 word3 ... word12"
mnemonicToSeed(mnemonic, passphrase?) → 32 bytes (PBKDF2, 100K iterations)
deriveKey(seed) → non-extractable AES-GCM CryptoKey

// Encryption: random IV per record, authenticated
// packages/memory/src/lance-encryptor.ts
class LanceEncryptor {
  encrypt(data) → [IV: 12B | ciphertext: N bytes | auth tag: 16B]
  decrypt(encData) → plaintext (throws if tampered)
}

// Sync: encrypt locally → PUT to gateway → GET and decrypt
// packages/memory/src/sync.ts
class E2EESyncService {
  encryptAndSync(path, userId)      // Upload encrypted blob
  recoverAndDecrypt(userId, path)   // Download and decrypt
  listRemoteSnapshots(userId)       // Metadata only (no content)
}
```

### Declarative Memory Store

File-backed per-session memory:

```typescript
// packages/learning/src/memory-store.ts
class MemoryStore {
  // Files: ~/.qubit/memories/MEMORY.md (2200 char limit)
  //        ~/.qubit/memories/USER.md   (1375 char limit)
  // Delimiter: § (section sign)
  // Frozen snapshot at session start (system prompt)
  // Live mutations via add/replace/remove

  // Threat scanning on every write:
  //   "ignore instructions", "you are now", "forget everything",
  //   "override safety", invisible Unicode (U+200B-200F, FEFF, etc.)
}
```

---

## 14. Ensemble Brain — Self-Improvement

The Ensemble Brain is Qubit's unique self-improvement pipeline. After every successful interaction, it tries to distill reusable skills.

### Pipeline

```
User Request → Worker (primary LLM)
                  │
                  ▼
            ┌──────────┐
            │  Critic   │  Independent model evaluates quality
            │ (separate │  Returns: { pass, confidence, reasoning, suggestions }
            │  model)   │  Threshold: confidence ≥ 0.7
            └─────┬────┘
                  │ pass=true
                  ▼
            ┌──────────┐
            │ Distiller │  Extracts reusable Skill with:
            │           │    name, description, code, inputSchema, examples
            │           │  Validates against Zod SkillSchema
            └─────┬────┘
                  │
                  ▼
            ┌──────────┐
            │ SkillMgr  │  Embeds skill name+description
            │ (LanceDB) │  Stores for future ANN retrieval
            └──────────┘
```

### Ensemble Orchestrator

```typescript
// packages/learning/src/ensemble.ts
class EnsembleOrchestrator {
  ENSEMBLE_MIN_LAYER = 3  // Only runs when Arbiter allows Layer 3

  async run(workerOutput, taskDescription, sessionId) → EnsembleTrace {
    // 1. Critic evaluation (uses different model than worker)
    const verdict = await critic.evaluate(workerOutput, taskDescription)
    if (!verdict.pass) return trace  // Short-circuit, no distillation

    // 2. Distiller extraction
    const result = await distiller.distill(workerOutput, verdict, taskDescription)
    // Returns Skill { name, description, code, inputSchema, examples, version: 1 }
  }
}
```

### Critic

```typescript
// packages/learning/src/critic.ts
class Critic {
  MAX_WORKER_OUTPUT_CHARS = 50_000
  INJECTION_PATTERNS = [/<system.*/, /<instruction.*/, /<human.*/]

  async evaluate(workerOutput, taskDescription) → CriticVerdict {
    // 1. Sanitize output (strip system/instruction/human tags)
    // 2. Call critic model with explicit JSON-only instruction
    // 3. Retry on parse failure (max 2 retries)
    // 4. Enforce minConfidence threshold (0.7)
    // Returns: { pass, confidence: 0-1, reasoning, suggestions[] }
  }
}
```

### Distiller

```typescript
// packages/learning/src/distiller.ts
class Distiller {
  MAX_WORKER_OUTPUT_CHARS = 100_000

  async distill(workerOutput, verdict, taskDescription) → DistillerResult {
    // 1. Short-circuit if verdict.pass = false
    // 2. Call LLM with task + critic suggestions + execution trace
    // 3. Extract: { name (snake_case), description, code (TypeScript), inputSchema, examples }
    // 4. Validate with Zod
    // 5. Return Skill with id, version=1, createdAt
  }
}
```

### Self-Healing Skills

When a distilled skill fails at runtime:

```typescript
// packages/learning/src/healer.ts
class SkillHealer {
  DEFAULT_MAX_ATTEMPTS = 3
  MAX_ERROR_CHARS = 10_000

  async heal(skill, runtimeError, taskDescription) → HealResult {
    for (let i = 0; i < maxAttempts; i++) {
      // 1. Sanitize error (redact injection patterns)
      // 2. Build repair prompt: source code + error + task
      // 3. Call repair model (claude-sonnet-4-6)
      // 4. Run Critic on repaired code
      // 5. If pass → register with version++, return healed=true
      // 6. If fail → retry with critic suggestions
    }
    return { healed: false, attempts, errors }
  }
}
```

### Context Compression

Keeps conversations within token budget:

```typescript
// packages/learning/src/context-compressor.ts
class ContextCompressor {
  thresholdPercent: 0.50    // Trigger at 50% of context window
  summaryTargetRatio: 0.60  // Keep 60% for recent messages
  protectHeadCount: 3       // Never compress first 3 messages

  async compress(messages, summarize?) → ContextCompressionResult {
    // 1. Prune old tool results (keep last 4, truncate older to 200 chars)
    // 2. Protect head (system prompt + first exchange)
    // 3. Walk backward from end, accumulate "tail" within budget
    // 4. Middle = everything else
    // 5. LLM-summarize middle into single "CONTEXT SUMMARY" message
    // 6. Return [head + summary + tail]
  }
}
```

### Trajectory Recording

Saves conversation trajectories for training:

```typescript
// packages/learning/src/trajectory.ts
saveTrajectory(turns, model, completed, opts) → filePath
  // Completed: ~/.qubit/sessions/trajectory_samples.jsonl
  // Failed:    ~/.qubit/sessions/failed_trajectories.jsonl
  // Format: ShareGPT-compatible JSONL

compressTrajectory(turns, config) → compressed
  // Protects first system/human/gpt/tool turn + last 4 turns
  // Compresses middle to ~750 tokens summary
  // Target: 15,250 tokens max
```

### Arbiter — Budget Governor

```typescript
// packages/learning/src/arbiter.ts
class Arbiter {
  // Layer gates:
  layer3BudgetThreshold: 0.30     // Need 30% budget for Layer 3
  layer2BudgetThreshold: 0.15     // Need 15% for Layer 2
  layer1BudgetThreshold: 0.05     // Need 5% for Layer 1
  layer3LatencyThreshold: 15_000  // Disable Layer 3 if avg > 15s
  layer2LatencyThreshold: 30_000  // Disable Layer 2 if avg > 30s
  maxTurnsForLayer3: 50           // Disable Layer 3 after 50 turns

  evaluate(state) → ArbiterDecision {
    maxLayer: 0|1|2|3,
    reason: string,
    disabled: string[],         // e.g., ["ensemble_brain", "learning_loop"]
    budgetRemaining: 0-1,
  }

  // Layer 3 subsystems disabled when gates trigger:
  //   skill_auto_creation, context_compression, trajectory_saving,
  //   learning_loop, ensemble_brain

  // User override: userRequestedDeepThinking → always Layer 3
}
```

---

## 15. Security Model

### Permission Modes

| Mode | Behavior |
|------|----------|
| `default` | Ask user approval for destructive operations |
| `auto` | Auto-approve all (ML risk classifier) |
| `bypassPermissions` | No approval needed (trusted environments) |
| `plan` | Read-only mode (deny write tools) |

### Threat Scanning

Both the `cron` and `memory` tools scan for prompt injection:

```typescript
// 13 injection patterns:
/ignore.*instructions/i
/disregard.*rules/i
/you are now/i
/forget.*(everything|all|instructions)/i
/override.*(safety|instructions|rules)/i
/curl|wget|nc -e/        // Data exfiltration
/rm -rf \//               // System destruction
/chmod 777/               // Privilege escalation
/base64.*sh/              // Encoded payloads

// Invisible Unicode detection:
U+200B-200F (zero-width chars)
U+2028-202E (line/paragraph separators)
U+2060-2069 (invisible operators)
U+FEFF, U+FFFE, U+FFFF (BOM/non-characters)
```

### Credential Security

| System | Method |
|--------|--------|
| API keys in config | Stored plaintext in `config.json`, masked in API responses (first 4 + last 4 chars) |
| Dashboard auth | HMAC-SHA256 cookies (7-day, HttpOnly, SameSite=Lax) + constant-time comparison |
| OAuth tokens | `auth.json` with mode 0600, token rotation via refresh |
| Picoclaw credentials | AES-256-GCM encryption, HKDF-SHA256 key derivation from SSH key |
| License JWT | RS256 asymmetric verification (public key only on client) |
| E2EE memory sync | AES-256-GCM with BIP39 mnemonic-derived key, zero-knowledge server |
| Cache/state files | Unix mode 0600 (owner read/write only) |

### WASM Sandbox

Third-party plugins run in isolated WASM containers:
- No file system access (opaque handles only)
- No network access (must use provided APIs)
- Resource limits (CPU time, memory, call depth)
- No provider key access

### Input Validation

- Session IDs: `id.replace(/[^a-zA-Z0-9_-]/g, '')`
- File paths: Extension allowlists, path traversal protection
- API body size: 1MB maximum
- JSON parsing: Strict Zod schema validation
- URL safety: SSRF protection on vision tool (magic byte detection)

---

## 16. Licensing & Payments

### License Architecture

JWT RS256-based licensing with offline-first design:

```typescript
// packages/core/src/license/types.ts
type LicenseTier = 'free' | 'pro' | 'team' | 'enterprise'
type LicenseStatus = 'active' | 'trial' | 'expired' | 'suspended' | 'revoked'
type DegradationMode = 'full' | 'read-only' | 'blocked'

interface LicenseToken {    // JWT claims
  sub: string               // User/org ID
  iss: 'qubit.sh'           // Issuer
  aud: 'qubit-cli'          // Audience
  iat: number               // Issued at
  exp: number               // Expiration
  jti?: string              // JWT ID (for revocation)
  tier: LicenseTier
  billing_provider?: 'stripe' | 'lemonsqueezy'
  subscription_id?: string
  seats?: number             // Team/enterprise seat count
  features?: string[]        // Feature flags
  org_name?: string
}
```

### How Licensing Works

```
CLI Boot
    │
    ▼
┌─ Check QUBIT_LICENSE_KEY env ─┐
│   Valid JWT → save to cache,   │
│   return 'full' mode           │
└──────────┬─────────────────────┘
           │ (no env var)
           ▼
┌─ Load from cache ─────────────┐
│   Cache fresh + token valid →  │
│   return 'full' mode           │
└──────────┬─────────────────────┘
           │ (cache stale)
           ▼
┌─ Online refresh ──────────────┐
│   Fetch fresh JWT from server  │
│   Valid → 'full', save cache   │
│   Revoked → 'read-only'       │
└──────────┬─────────────────────┘
           │ (offline)
           ▼
┌─ Offline grace ───────────────┐
│   Within 72 hours → use cache  │
│   Grace expired → 'read-only'  │
└──────────┬─────────────────────┘
           │ (no license at all)
           ▼
┌─ Free tier ───────────────────┐
│   Return 'full' mode (free)    │
└────────────────────────────────┘
```

### Degradation Modes

| Status | Mode | Behavior |
|--------|------|----------|
| active, trial | `full` | All features available |
| expired, suspended | `read-only` | Read tools work, write tools blocked |
| revoked, unknown | `blocked` | CLI exits with error, prompts renewal |

### Payment Integration

The `billing_provider` claim supports:
- **Stripe** — Standard subscription management
- **LemonSqueezy** — Alternative payment processor

The license server (external, not in this repo) handles:
1. User signs up at qubit.sh
2. Payment via Stripe/LemonSqueezy
3. Server generates RS256-signed JWT
4. Client verifies with embedded public key (no shared secrets)
5. JTI enables server-side revocation

### License Cache

```
~/.qubit/license.json (mode 0600)
{
  "jwt": "eyJhbG...",
  "token": { parsed claims },
  "cachedAt": 1712460000,
  "lastVerifiedAt": 1712460000
}

Cache TTL: 24 hours (re-verify online)
Grace period: 72 hours (offline tolerance)
```

---

## 17. Distribution & Updates

### Single Binary Compilation

```bash
bun build --compile --target=bun-linux-x64 apps/qubit-cli/src/index.ts --outfile qubit
```

### Supported Platforms

| Platform | Architecture | Binary |
|----------|-------------|--------|
| Linux | x64 | `qubit-linux-x64` |
| Linux | ARM64 | `qubit-linux-arm64` |
| macOS | Apple Silicon | `qubit-darwin-arm64` |
| macOS | Intel | `qubit-darwin-x64` |
| Windows | x64 | `qubit-win-x64.exe` |

### OTA Self-Update

```typescript
// packages/core/src/distribution/ota-check.ts
checkForUpdate(config) {
  // 1. Throttle: skip if checked within 24 hours
  // 2. Fetch: GET https://api.github.com/repos/{owner}/{repo}/releases/latest
  // 3. Compare: semver comparison (current vs latest tag)
  // 4. Timeout: 3 seconds (never blocks boot)
  // 5. Silent failure on network errors
}

// Skip conditions:
// - QUBIT_DISABLE_OTA=true
// - QUBIT_MANAGED=homebrew (managed by package manager)
// - CI=true (CI environment)
// - QUBIT_DEV=true (development mode)

applyPendingUpdate(config) {
  // 1. Download release binary
  // 2. SHA256 checksum verification
  // 3. Extract archive (tar.gz/zip)
  // 4. Atomic rename (temp → running path)
}
```

### CLI Boot with OTA

```typescript
// apps/qubit-cli/src/index.ts
async function boot() {
  // Stage 1: License Gate
  const state = await gate.enforce()
  if (state.mode === 'blocked') process.exit(1)

  // Stage 2: OTA Check (non-blocking, background)
  checkForUpdate({...}).then(msg => { if (msg) console.error(msg) }).catch(() => {})

  // Stage 3: Full CLI
  await import('@qubit/qubit-dev/entrypoints/cli')
}
```

---

## 18. CLI Reference

```bash
# Interactive agent
qubit                          # Start interactive session
qubit "your prompt here"       # One-shot query
qubit --model gpt-4o           # Use specific model
qubit --resume                 # Resume last session

# Configuration
qubit config show              # Show config
qubit config set key=value     # Set config value
qubit login                    # Configure API keys
qubit model list               # List models
qubit model set-default <name> # Set default

# Gateway
qubit gateway start            # Start gateway
qubit gateway stop             # Stop gateway
qubit gateway status           # Check status
qubit gateway logs             # View logs

# Skills
qubit skills list              # List installed
qubit skills search "query"    # Search
qubit skills install <name>    # Install from registry
qubit skills uninstall <name>  # Remove

# Diagnostics
qubit doctor                   # Health checks
qubit cost                     # Token usage and costs
qubit status                   # System status
qubit version                  # Version info
qubit update                   # Check for updates
```

---

## 19. Adding New Skills

### Step 1: Create the Skill Directory

```bash
mkdir -p ~/.qubit/skills/my-skill
```

### Step 2: Write SKILL.md

```markdown
---
name: my-skill
description: When to use this skill — the agent matches this text to decide
emoji: "🔧"
metadata:
  openclaw:
    primaryEnv: MY_API_KEY
    requires:
      env: ["MY_API_KEY"]
      bins: ["curl"]
---

## Instructions

You are an expert at [domain]. When the user asks about [topic]:

1. First, check [precondition]
2. Then, use the `bash` tool to run: `curl -H "Authorization: Bearer $MY_API_KEY" ...`
3. Parse the response and present results

### Examples

**User:** "Do X with Y"
**Agent:** Uses bash tool to call API, formats response as table

### Constraints

- Never expose the API key in output
- Always validate input before making API calls
- Limit results to 10 items
```

### Step 3: Verify

```bash
# Via CLI
qubit skills list           # Should show "my-skill"
qubit skills search "my"    # Fuzzy search

# Via API
curl http://localhost:18790/api/skills | jq
```

### Skill Metadata Fields

| Field | Required | Description |
|-------|----------|-------------|
| `name` | Yes | Unique skill identifier |
| `description` | Yes | When to use this skill (agent uses this for matching) |
| `emoji` | No | Display emoji |
| `metadata.openclaw.primaryEnv` | No | Primary environment variable |
| `metadata.openclaw.requires.env` | No | Required env vars (checked at discovery) |
| `metadata.openclaw.requires.bins` | No | Required system binaries (checked at discovery) |

### Skill Discovery Paths (in priority order)

1. `~/.qubit/workspace/skills/` — Project-specific
2. `~/.qubit/skills/` — User-installed
3. `~/.agents/skills/` — Global

---

## 20. Adding New Tools

### Step 1: Create the Tool File

```typescript
// packages/tools/src/my-tool.ts
import { BaseTool } from '@qubit/core'
import { z } from 'zod'
import type { ToolExecutionContext, ToolResult } from '@qubit/core/types'

const inputSchema = z.object({
  query: z.string().describe('The search query'),
  limit: z.number().min(1).max(100).optional().default(10),
})

export class MyTool extends BaseTool<typeof inputSchema> {
  readonly name = 'my_tool'
  readonly description = 'Does something useful with the query'
  readonly inputSchema = inputSchema
  readonly permission = 'default' as const  // 'default' | 'auto' | 'bypassPermissions' | 'plan'
  readonly readonly = true                   // true = safe, no side effects

  async execute(
    input: z.infer<typeof inputSchema>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    try {
      // Your tool logic here
      const result = `Found ${input.limit} results for "${input.query}"`
      return this.ok(result)
    } catch (error) {
      return this.err(`Failed: ${(error as Error).message}`)
    }
  }
}
```

### Step 2: Register the Tool

```typescript
// packages/tools/src/index.ts
export { MyTool } from './my-tool.js'

// apps/gateway-server/src/index.ts (or wherever tools are registered)
import { MyTool } from '@qubit/tools'
tools.register(new MyTool())
```

### Step 3: Test

```typescript
// packages/tools/src/my-tool.test.ts
import { describe, test, expect } from 'bun:test'
import { MyTool } from './my-tool'

describe('MyTool', () => {
  const tool = new MyTool()
  const ctx = { sessionId: 'test', workspaceRoot: '/tmp', permissionMode: 'auto' as const }

  test('returns results for valid query', async () => {
    const result = await tool.execute({ query: 'hello', limit: 5 }, ctx)
    expect(result.isError).toBeUndefined()
    expect(result.content[0].text).toContain('hello')
  })
})
```

### Tool Permission Modes

| Mode | When to Use |
|------|------------|
| `default` | Tool modifies state or has side effects |
| `auto` | Safe, read-only utility (sleep, synthetic output) |
| `bypassPermissions` | Infrastructure tool (never prompt user) |
| `plan` | Read-only analysis tool |

---

## 21. Adding New LLM Providers

### For OpenAI-Compatible APIs (Easy)

Just add a model to config — the OpenAI adapter handles it:

```json
{
  "model_list": [{
    "model_name": "deepseek-v3",
    "model": "deepseek-chat",
    "api_key": "sk-...",
    "api_base": "https://api.deepseek.com/v1",
    "enabled": true
  }]
}
```

### For Custom APIs (Full Provider)

```typescript
// packages/providers/src/my-provider/index.ts
import type { ProviderAdapter, QueryOptions, StreamChunk } from '@qubit/core/types'
import { Pool } from 'undici'

export class MyProvider implements ProviderAdapter {
  readonly name = 'my-provider'
  private pool: Pool

  constructor(private apiKey: string, baseUrl: string) {
    this.pool = new Pool(baseUrl, {
      connections: 4,
      keepAliveTimeout: 60_000,
      allowH2: true,
    })
  }

  async *query(options: QueryOptions): AsyncGenerator<StreamChunk> {
    const response = await this.pool.request({
      method: 'POST',
      path: '/v1/chat',
      headers: { 'Authorization': `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        model: options.model.id,
        messages: options.messages,
        stream: true,
      }),
    })

    // Parse your API's SSE stream
    for await (const chunk of response.body) {
      const data = JSON.parse(chunk.toString())
      if (data.text) {
        yield { type: 'text', delta: data.text }
      }
      if (data.done) {
        yield { type: 'usage', data: { inputTokens: data.input, outputTokens: data.output } }
        yield { type: 'done' }
      }
    }
  }

  async close() { await this.pool.close() }
}
```

### Register in ModelRegistry

```typescript
// packages/providers/src/registry.ts
registry.add({
  id: 'my-model-v1',
  provider: 'my-provider',
  name: 'My Model v1',
  contextWindow: 128_000,
  maxOutput: 16_384,
  supportsVision: false,
  costPerInputToken: 0.000001,
  costPerOutputToken: 0.000005,
})
```

---

## 22. Adding New Channels

### Channel Configuration

Add the channel to `~/.qubit/config.json`:

```json
{
  "channels": {
    "my-channel": {
      "token": "...",
      "webhook_url": "...",
      "enabled": true
    }
  }
}
```

### Gateway Adapter

Channel adapters live in `packages/tools/src/hermes/gateway/`:

```typescript
// packages/tools/src/hermes/gateway/my-channel.ts
import type { GatewayAdapter, IncomingMessage, OutgoingMessage } from './types'

export class MyChannelAdapter implements GatewayAdapter {
  readonly platform = 'my-channel'

  async handleWebhook(request: Request): Promise<IncomingMessage | null> {
    const body = await request.json()
    return {
      platform: 'my-channel',
      userId: body.sender_id,
      chatId: body.chat_id,
      text: body.message,
      attachments: [],
    }
  }

  async sendMessage(msg: OutgoingMessage): Promise<void> {
    await fetch(this.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: msg.chatId, text: msg.text }),
    })
  }
}
```

### Register in Gateway

```typescript
// apps/gateway-server/src/index.ts
import { MyChannelAdapter } from '@qubit/tools/hermes/gateway/my-channel'
runner.registerAdapter(new MyChannelAdapter(config.channels['my-channel']))
```

---

## 23. Development Guide

### Project Structure

```
qubit/
├── packages/
│   ├── core/           # Effect ADT, QueryEngine, CostTracker, ToolRegistry
│   ├── providers/      # 5 LLM providers + ModelRegistry + ModelRouter
│   ├── memory/         # LanceDB, E2EE sync, dep graphs, sessions
│   ├── learning/       # Ensemble Brain, Arbiter, Healer, Trajectory
│   ├── tools/          # 40+ tool implementations
│   │   ├── src/
│   │   │   ├── hermes/       # 45 files (browser, vision, tts, gateway/)
│   │   │   └── picoclaw/     # 15 files (auth, tokenizer, health, updater)
│   ├── gateway-core/   # Gateway-optimized core (memory-host-sdk)
│   ├── qubit-dev/      # VS Code extension (TUI, commands, hooks)
│   └── skills/         # Skill discovery + registry
├── apps/
│   ├── gateway-server/ # Multi-channel gateway + dashboard API
│   ├── qubit-cli/      # CLI entry (license gate + OTA + boot)
│   └── web-ui/         # React dashboard (TanStack Router + Tailwind + Jotai)
├── srcodes/            # Reference repos (READ-ONLY, never modify)
└── docs/               # Documentation
```

### Naming Conventions

| Type | Convention | Example |
|------|-----------|---------|
| Files | kebab-case | `skill-manager.ts` |
| Classes | PascalCase | `SkillManager` |
| Types | PascalCase | `CriticVerdict` |
| Constants | UPPER_SNAKE_CASE | `MAX_TOKENS` |
| Tests | Co-located | `critic.test.ts` next to `critic.ts` |

### Development Rules

1. **150 lines max** per file — 1 class or 3 functions
2. **TDD** — tests before implementation, co-located files
3. **Callback I/O** — no direct HTTP/FS calls in business logic, inject as callbacks
4. **srcodes traceability** — cite source file + line numbers when porting
5. **QUBIT_ prefix** — all env vars, no competitor names in user-facing output

### Commands

```bash
pnpm install                 # Bootstrap workspace
bun run build                # Build all packages
bun run test                 # Test all packages
bun run lint                 # Lint with oxlint
bun run gateway              # Start gateway (port 18789)
bun run agent                # Start CLI agent

# Single package
bun test packages/learning/src/critic.test.ts
bunx tsc --noEmit packages/core/src/effect.ts
```

### Key Design Patterns

| Pattern | Where | Why |
|---------|-------|-----|
| **Effect ADT** | `core/effect.ts` | Typed side effects, testable business logic |
| **CPS Interpreter** | `core/interpreter.ts` | I/O decoupled from logic |
| **Callback I/O** | All packages | `queryFn`, `readFileFn`, `embedFn` injected, never imported |
| **Async Generator Streaming** | Providers, QueryEngine | Stream-first architecture |
| **Undici Connection Pools** | All providers | HTTP/2, persistent connections |
| **Content-Hash Dedup** | `memory/embedding-cache.ts` | SHA-256 avoids redundant embeddings |
| **Adaptive Backoff** | `memory/bg-worker.ts` | Yields under CPU pressure |
| **Rolling Window** | `learning/arbiter.ts` | 5-entry latency window for decisions |

---

## 24. File & Directory Map

### packages/core/src/

| File | Exports | Purpose |
|------|---------|---------|
| `effect.ts` | `TypedEffect` | 10-variant algebraic data type |
| `interpreter.ts` | `EffectInterpreter` | CPS I/O executor |
| `query-engine.ts` | `QueryEngine`, `ProviderAdapter`, `StreamChunk` | Agent loop |
| `cost-tracker.ts` | `CostTracker`, `CostEntry` | Usage + USD tracking |
| `permission.ts` | `PermissionManager`, `PermissionResult` | Tool approval |
| `tool.ts` | `BaseTool`, `ToolRegistry` | Tool framework |
| `types/index.ts` | `Tool`, `ToolResult`, `Message`, `ModelInfo`, `QueryOptions`, etc. | Shared types |
| `license/verifier.ts` | `verifyLicenseToken` | RS256 JWT verification |
| `license/cache.ts` | `LicenseCache` | Offline license cache |
| `license/gate.ts` | `LicenseGate` | Boot decision tree |
| `distribution/ota-check.ts` | `checkForUpdate`, `applyPendingUpdate` | Self-update |

### packages/tools/src/

| File | Tool Name | Description |
|------|-----------|-------------|
| `bash.ts` | bash | Shell execution |
| `file-read.ts` | read | File reading |
| `file-write.ts` | write | File creation |
| `file-edit.ts` | edit | Atomic string replacement |
| `glob.ts` | glob | File search |
| `grep.ts` | grep | Text search |
| `web-fetch.ts` | web_fetch | URL content |
| `web-search.ts` | web_search | Multi-engine search |
| `agent.ts` | agent | Sub-agent spawning |
| `mcp.ts` | mcp | MCP protocol client |
| `skill.ts` | skill | Skill management |
| `cron.ts` | cron | Scheduled tasks |
| `task.ts` | task | Task management |
| `sessions.ts` | sessions | Session search |
| `sleep.ts` | sleep | Async sleep |
| `synthetic-output.ts` | synthetic_output | Structured output |
| `registry.ts` | registry | Tool introspection |
| `worker-pool.ts` | — | Shell process pool |
| `hermes/browser-tool.ts` | browser | Browser automation |
| `hermes/code-execution-tool.ts` | execute_code | Code sandbox |
| `hermes/vision-tool.ts` | vision_analyze | Image analysis |
| `hermes/delegation-tool.ts` | delegate_task | Parallel delegation |
| `hermes/tts-tool.ts` | text_to_speech | Text-to-speech |
| `hermes/memory-tool.ts` | memory | Declarative memory |
| `hermes/todo-tool.ts` | todo | Todo management |
| `hermes/gateway/*.ts` | — | 13 channel adapters |
| `picoclaw/auth.ts` | — | OAuth PKCE |
| `picoclaw/credential.ts` | — | AES-256-GCM storage |
| `picoclaw/tokenizer.ts` | — | Token estimation |
| `picoclaw/health.ts` | — | K8s probes |
| `picoclaw/updater.ts` | — | Self-update |

### packages/learning/src/

| File | Class | Purpose |
|------|-------|---------|
| `index.ts` | `LearningEngine` | Orchestrates observe/findSkills |
| `ensemble.ts` | `EnsembleOrchestrator` | Worker→Critic→Distiller pipeline |
| `critic.ts` | `Critic` | Independent model verification |
| `distiller.ts` | `Distiller` | Skill extraction |
| `skill-manager.ts` | `SkillManager` | LanceDB-backed skill store |
| `arbiter.ts` | `Arbiter` | 4-layer budget governor |
| `healer.ts` | `SkillHealer` | Auto-repair failed skills |
| `context-compressor.ts` | `ContextCompressor` | Token budget management |
| `trajectory.ts` | — | Session recording/compression |
| `memory-store.ts` | `MemoryStore` | File-backed declarative memory |
| `observer.ts` | `Observer` | Event tracing |
| `types.ts` | — | All learning types |

### packages/memory/src/

| File | Class | Purpose |
|------|-------|---------|
| `index.ts` | `MemoryEngine` | LanceDB vector store |
| `embedding-cache.ts` | `EmbeddingCache` | Content-hash dedup |
| `session-db.ts` | `SessionDB` | SQLite + FTS5 sessions |
| `key-derivation.ts` | — | BIP39 → PBKDF2 → AES key |
| `lance-encryptor.ts` | `LanceEncryptor` | AES-256-GCM encryption |
| `sync.ts` | `E2EESyncService` | Zero-knowledge cloud sync |
| `dep-graph.ts` | `DependencyGraph` | Semantic file relationships |
| `import-parser.ts` | `parseImports()` | JS/TS import extraction |
| `dep-watcher.ts` | `DependencyWatcher` | Filesystem watcher |
| `bg-worker.ts` | `BackgroundSynthesizer` | Idle-time pre-indexing |

### packages/providers/src/

| File | Class | Purpose |
|------|-------|---------|
| `registry.ts` | `ModelRegistry` | 30+ built-in model definitions |
| `router.ts` | `ModelRouter` | Smart routing (vision/coding/simple/complex) |
| `anthropic/index.ts` | `AnthropicProvider` | Native Claude API SSE |
| `openai/index.ts` | `OpenAIProvider` | Native ChatGPT API SSE |
| `google/index.ts` | `GoogleProvider` | Gemini via OpenAI compat |
| `ollama/index.ts` | `OllamaProvider` | Local models via OpenAI compat |
| `openrouter/index.ts` | `OpenRouterProvider` | 200+ models via OpenAI compat |

---

## 25. Troubleshooting

### Bun Segfault on Large Test Suites

Known Bun v1.3.x issue running 40+ test files simultaneously:

```bash
# Instead of: bun run test (all packages)
# Run individually:
bun test packages/learning/
bun test packages/memory/
bun test apps/gateway-server/
```

### "Cannot find module" Errors

```bash
pnpm install && bun run build
```

### Dashboard 401 Unauthorized

```bash
export QUBIT_DASHBOARD_TOKEN=your-token
# Navigate to http://localhost:18790/launcher-login
```

### Gateway Won't Start

```bash
lsof -i :18789        # Check port availability
kill -9 <PID>          # Kill stale process
bun run gateway        # Restart
```

### LanceDB / Memory Errors

```bash
rm -rf ~/.qubit/memory/lancedb_store   # Reset vector store
```

### License Issues

```bash
# Check license state
cat ~/.qubit/license.json | jq .token.tier

# Override with env var
export QUBIT_LICENSE_KEY="eyJhbG..."

# Clear cache (force re-verify)
rm ~/.qubit/license.json
```

### Slow Embedding Generation

```bash
# Check cache hit rate
# In code: embeddingCache.getStats()
# → { size: 1250, hits: 890, misses: 360 }
# High miss rate = many unique files, consider increasing batch size
```

### OTA Update Not Working

```bash
# Check if disabled
echo $QUBIT_DISABLE_OTA
echo $QUBIT_MANAGED

# Force check
qubit update --check

# Manual update
curl -L https://github.com/qubit-ai/qubit/releases/latest/download/qubit-linux-x64 -o qubit
chmod +x qubit
```

---

*Built with TypeScript, Bun, and the combined power of four open-source AI projects.*
