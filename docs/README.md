# Qubit — Documentation

> The AI Super-Agent: One runtime, every channel, self-improving intelligence.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Quick Start](#quick-start)
4. [Configuration](#configuration)
5. [Tools](#tools)
6. [Skills](#skills)
7. [Multi-Channel Gateway](#multi-channel-gateway)
8. [Web Dashboard](#web-dashboard)
9. [LLM Providers](#llm-providers)
10. [Memory System](#memory-system)
11. [Ensemble Brain (Self-Improvement)](#ensemble-brain)
12. [Security](#security)
13. [Deployment](#deployment)
14. [CLI Reference](#cli-reference)
15. [API Reference](#api-reference)
16. [Development Guide](#development-guide)
17. [Troubleshooting](#troubleshooting)

---

## Overview

Qubit is an AI super-agent platform that unifies:

- **130+ tools** — file operations, shell execution, web search, browser automation, image generation, code execution, and more
- **200+ skills** — reusable knowledge modules for GitHub, DevOps, research, creative tasks, smart home, and more
- **30+ LLM providers** — Claude, GPT, Gemini, Ollama, OpenRouter, DeepSeek, Mistral, and others
- **19+ messaging channels** — Telegram, Discord, Slack, WhatsApp, Signal, Matrix, Email, SMS, and more
- **Self-improving intelligence** — Ensemble Brain that learns from interactions and distills reusable skills

The platform runs on **Bun** (not Node.js), uses **pnpm** for package management, and is organized as a monorepo with clean dependency boundaries.

### Key Differentiators

| Feature | Description |
|---------|-------------|
| **Effect ADT** | All agent actions are typed algebraic data types — no side effects in business logic |
| **Ensemble Brain** | Worker→Critic→Distiller pipeline learns from every interaction |
| **Self-Healing** | Failed skills are automatically repaired at runtime |
| **E2EE Memory** | AES-256-GCM encrypted sync — server never sees your data |
| **WASM Sandbox** | Third-party plugins execute in isolated WASM containers |
| **Arbiter** | 4-layer budget governor prevents cost runaway |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    User Interfaces                           │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐  │
│  │ CLI TUI  │  │   Web    │  │ Telegram │  │  Discord   │  │
│  │(Ink/React)│  │Dashboard │  │   Bot    │  │   Bot      │  │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └─────┬──────┘  │
│       │              │              │               │        │
│  ┌────▼──────────────▼──────────────▼───────────────▼────┐   │
│  │              Gateway Server (port 18789)               │   │
│  │         WebSocket + REST + Channel Adapters            │   │
│  └────────────────────────┬──────────────────────────────┘   │
│                           │                                   │
│  ┌────────────────────────▼──────────────────────────────┐   │
│  │                  @qubit/core                           │   │
│  │  QueryEngine → Effect ADT → CPS Interpreter           │   │
│  │  CostTracker │ ToolRegistry │ PermissionSystem         │   │
│  └──────┬───────────┬──────────────┬─────────────────────┘   │
│         │           │              │                          │
│  ┌──────▼───┐ ┌─────▼─────┐ ┌─────▼──────┐                  │
│  │@qubit/   │ │ @qubit/   │ │ @qubit/    │                  │
│  │providers │ │ memory    │ │ learning   │                  │
│  │30+ LLMs  │ │ LanceDB   │ │ Ensemble   │                  │
│  │ModelRoute│ │ E2EE Sync │ │ Brain      │                  │
│  └──────────┘ └───────────┘ └────────────┘                  │
│                                                              │
│  ┌───────────────────────────────────────────────────────┐   │
│  │                  @qubit/tools (130+)                   │   │
│  │  bash │ file-edit │ web-search │ agent │ mcp │ cron   │   │
│  │  browser │ vision │ tts │ delegation │ image-gen      │   │
│  └───────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### Package Dependency Rule

Lower layers never import higher layers. No circular imports.

```
@qubit/core          ← Foundation (Effect ADT, QueryEngine, Tool types)
    ↑
@qubit/providers     ← 30+ LLM providers, ModelRegistry, ModelRouter
@qubit/memory        ← LanceDB vector store, EmbeddingCache, E2EE
    ↑
@qubit/learning      ← Ensemble Brain, Arbiter, Trajectory
@qubit/tools         ← 130+ tool implementations
    ↑
apps/gateway-server  ← Multi-channel WebSocket gateway
apps/qubit-cli       ← Terminal agent CLI
apps/web-ui          ← React web dashboard
```

### Core Pattern: Effect ADT

Every agent action is a typed algebraic data type. The CPS interpreter handles I/O externally — **no side effects in business logic**.

```typescript
type TypedEffect =
  | { type: 'CallTool'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'CallCritic'; traceId: string; workerOutput: string }
  | { type: 'CallDistiller'; traceId: string; workerOutput: string; criticVerdict: unknown }
  | { type: 'EmitTokens'; delta: string }
  | { type: 'Log'; level: 'info' | 'warn' | 'error'; message: string }
  | { type: 'UpdateMemory'; key: string; value: unknown }
  | { type: 'Usage'; inputTokens: number; outputTokens: number }
  | { type: 'Done' }
  | { type: 'Error'; message: string; retryable: boolean }
```

### Callback I/O Pattern

All LLM calls and file I/O are injected as callback functions, never instantiated directly:

```typescript
class Critic {
  constructor(config: EnsembleConfig, queryFn: QueryFn) {}
  // queryFn is a callback — enables unit testing with mocks
}
```

---

## Quick Start

### Prerequisites

- **Bun** v1.3+ — [Install](https://bun.sh)
- **pnpm** v9+ — `npm install -g pnpm`

### Installation

```bash
git clone <repo-url> qubit && cd qubit
pnpm install          # Bootstrap workspace
bun run build         # Build all packages
```

### Run the Agent (CLI)

```bash
bun run agent
```

This starts the interactive terminal agent with the React/Ink TUI.

### Run the Gateway

```bash
bun run gateway
```

Starts the multi-channel gateway on port **18789**. Configure channels via the web dashboard or config file.

### Run the Web Dashboard

The dashboard API runs on port **18790**:

```bash
bun run apps/gateway-server/src/dashboard/router.ts
```

The React frontend (development):

```bash
cd apps/web-ui && bun run dev
```

Opens at `http://localhost:5173` with hot-reload. API requests proxy to port 18790.

### Run Tests

```bash
bun run test                    # All packages
bun test packages/learning/     # Single package
bun test apps/gateway-server/   # Dashboard tests
```

### Lint

```bash
bun run lint                    # oxlint (Rust-based, fast)
```

---

## Configuration

Qubit uses a JSON configuration file at `~/.qubit/config.json`:

```json
{
  "agents": {
    "defaults": {
      "model": "claude-sonnet",
      "max_tokens": 8192
    }
  },
  "model_list": [
    {
      "model_name": "claude-sonnet",
      "model": "claude-sonnet-4-6",
      "api_key": "sk-ant-...",
      "enabled": true
    },
    {
      "model_name": "gpt-4o",
      "model": "gpt-4o",
      "api_key": "sk-...",
      "enabled": true
    }
  ],
  "channels": {
    "telegram": {
      "token": "1234567890:ABC...",
      "enabled": true
    },
    "discord": {
      "token": "MTI...",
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

All environment variables use the `QUBIT_` prefix:

| Variable | Description | Default |
|----------|-------------|---------|
| `QUBIT_MODEL` | Default LLM model | `claude-sonnet-4-6` |
| `QUBIT_API_KEY` | Default API key | — |
| `QUBIT_DATA_DIR` | Data directory | `~/.qubit/` |
| `QUBIT_CONFIG_PATH` | Config file path | `~/.qubit/config.json` |
| `QUBIT_GATEWAY_PORT` | Gateway port | `18789` |
| `QUBIT_DASHBOARD_PORT` | Dashboard API port | `18790` |
| `QUBIT_DASHBOARD_TOKEN` | Dashboard auth token | — |
| `QUBIT_LOG_LEVEL` | Log level | `info` |
| `QUBIT_VERSION` | Version string | `0.0.0-dev` |

Backward compatibility: `OPENCLAW_*` and `CLAUDE_CODE_*` prefixes are also accepted via `packages/core/src/config/env-compat.ts`.

---

## Tools

Qubit includes **130+ tools** organized into categories:

### Core Tools (Always Available)

| Tool | Description | Permission |
|------|-------------|------------|
| `bash` | Execute shell commands via worker pool | Requires approval for destructive ops |
| `file_read` | Read file contents with line ranges | Auto-approved |
| `file_write` | Create or overwrite files | Requires approval |
| `file_edit` | Atomic string replacement in existing files | Requires approval |
| `glob` | Search files by pattern | Auto-approved |
| `grep` | Text/regex search across files | Auto-approved |
| `web_fetch` | Fetch URL content | Auto-approved |
| `web_search` | Web search via provider | Auto-approved |
| `agent` | Spawn autonomous sub-agents | Auto-approved |
| `mcp` | Model Context Protocol server tools | Varies |
| `skill` | Execute installed skills | Auto-approved |
| `task` | Create/manage background tasks | Auto-approved |
| `cron` | Schedule recurring tasks | Requires approval |
| `sessions` | Manage conversation sessions | Auto-approved |
| `sleep` | Pause execution | Auto-approved |

### Hermes Tools (Extended Capabilities)

| Tool | Description |
|------|-------------|
| `browser` | Browser automation (CamoFox headless) |
| `code_execution` | Sandboxed code execution (Docker/local) |
| `vision` | Image analysis and description |
| `delegation` | Delegate tasks to specialized agents |
| `tts` | Text-to-speech generation |
| `image_generation` | AI image generation (DALL-E, Stable Diffusion) |
| `transcription` | Audio/video transcription |
| `url_safety` | URL threat analysis |
| `home_assistant` | Smart home device control |
| `approval` | Interactive approval workflows |
| `memory_kv` | Key-value memory store |
| `moa` | Mixture of Agents (multi-model consensus) |
| `context_compressor` | Token budget compression |
| `checkpoint` | Save/restore execution state |

### Picoclaw Tools

| Tool | Description |
|------|-------------|
| `tokenizer` | Token count estimation |
| `identity` | User identity validation |
| `health` | K8s-style health probes |
| `heartbeat` | Process liveness monitoring |
| `auth` | PKCE OAuth + token management |
| `credential` | AES-256-GCM encrypted credential storage |
| `updater` | OTA self-update from GitHub |

### Creating Custom Tools

```typescript
import { defineTool } from '@qubit/tools'

export const myTool = defineTool({
  name: 'my_tool',
  description: 'Does something useful',
  inputSchema: z.object({
    query: z.string().describe('The search query'),
  }),
  permission: 'default',
  execute: async ({ input, context }) => {
    // Tool logic here
    return { result: 'success', data: input.query }
  },
})
```

---

## Skills

Skills are reusable knowledge modules stored as `SKILL.md` files with YAML frontmatter:

```markdown
---
description: Generate unit tests for TypeScript code
tools: [file_read, file_write, bash]
---

# Test Generator

Given a TypeScript file, generate comprehensive unit tests...
```

### Installed Skills (200+)

| Category | Count | Examples |
|----------|-------|---------|
| **Software Development** | 30+ | TDD, debugging, code review, refactoring, planning |
| **GitHub** | 15+ | PR workflow, code review, issue management, auth |
| **Productivity** | 20+ | Google Workspace, Linear, Notion, OCR, PowerPoint |
| **Research** | 10+ | ArXiv, blog writing, prediction markets, paper analysis |
| **AI Agents** | 8+ | Claude Code, Codex, Hermes, multi-agent orchestration |
| **Media** | 12+ | GIF search, music, YouTube, audio/video processing |
| **Creative** | 8+ | ASCII art, design, music composition, diagrams |
| **DevOps** | 10+ | Docker, webhook subscriptions, CLI tools |
| **Data Science** | 6+ | Jupyter, analysis, visualization |
| **MLOps** | 8+ | HuggingFace, inference, training, vector DBs |
| **Smart Home** | 4+ | Home Assistant integration |
| **Red Team** | 5+ | Security testing, vulnerability analysis |
| **Email** | 3+ | Gmail, email automation |
| **Social Media** | 4+ | Twitter, Reddit, social posting |

### Managing Skills

```bash
# List installed skills
qubit skills list

# Search for skills
qubit skills search "github"

# Install from ClawHub
qubit skills install <name>

# Uninstall
qubit skills uninstall <name>
```

Or manage via the web dashboard at `/agent/skills`.

---

## Multi-Channel Gateway

The gateway routes messages between 19+ platforms and the Qubit agent.

### Supported Channels

| Channel | Protocol | Features |
|---------|----------|----------|
| **Telegram** | Bot API | Markdown, inline keyboards, file sharing |
| **Discord** | Gateway WebSocket | Embeds, slash commands, voice |
| **Slack** | Events API | Threading, reactions, slash commands |
| **WhatsApp** | Cloud API | Media sharing, quick replies |
| **Signal** | Signal CLI | E2E encrypted messaging |
| **Matrix** | Client-Server API | E2E encryption, federation |
| **Mattermost** | REST API | Threading, file upload |
| **DingTalk** | Robot API | Action cards, group chat |
| **Feishu/Lark** | Bot API | Card messages, token refresh |
| **WeCom** | Enterprise API | Async responses, media |
| **WeChat** | Official API | Media downloads, auth |
| **Email** | IMAP/SMTP | Attachments, HTML rendering |
| **SMS** | Twilio/API | Text messages |
| **Webhook** | HTTP POST | Generic integration |
| **IRC** | IRC protocol | Channel history, nicks |
| **Pico** | WebSocket | Direct internal protocol |
| **Home Assistant** | REST + WS | Device control, automation |

### Starting the Gateway

```bash
# Start with default config
bun run gateway

# Or with environment variables
QUBIT_GATEWAY_PORT=18789 \
QUBIT_CONFIG_PATH=~/.qubit/config.json \
bun run gateway
```

### Channel Configuration

Each channel is configured in `~/.qubit/config.json` under the `channels` key:

```json
{
  "channels": {
    "telegram": {
      "token": "BOT_TOKEN",
      "enabled": true,
      "allowed_users": [123456789]
    },
    "discord": {
      "token": "BOT_TOKEN",
      "guild_id": "1234567890",
      "enabled": true
    },
    "slack": {
      "bot_token": "xoxb-...",
      "app_token": "xapp-...",
      "enabled": true
    }
  }
}
```

---

## Web Dashboard

The dashboard provides a browser-based management interface.

### Components

| Component | Port | Technology |
|-----------|------|------------|
| **Backend API** | 18790 | Bun.serve TypeScript handlers |
| **Frontend** | 5173 (dev) | React 19 + TanStack Router + Tailwind + Jotai |

### Dashboard Pages

| Page | Path | Description |
|------|------|-------------|
| **Home** | `/` | Gateway status, recent sessions, system info |
| **Models** | `/models` | Add/edit/delete LLM models, set default |
| **Channels** | `/channels` | Configure messaging platform integrations |
| **Credentials** | `/credentials` | OAuth tokens and API keys |
| **Skills** | `/agent/skills` | Installed skills management |
| **Tools** | `/agent/tools` | Enable/disable agent tools |
| **Logs** | `/logs` | Live gateway process output |
| **Config** | `/config` | System configuration editor |
| **Raw Config** | `/config/raw` | Direct JSON editor |
| **Login** | `/launcher-login` | Dashboard authentication |

### Authentication

The dashboard uses HMAC-SHA256 cookie-based authentication:

1. Set a dashboard token: `QUBIT_DASHBOARD_TOKEN=your-secret-token`
2. Navigate to `/launcher-login`
3. Enter the token to receive a 7-day session cookie
4. API endpoints also accept `Authorization: Bearer <token>`

### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/config` | Get system configuration |
| `PUT` | `/api/config` | Replace configuration |
| `PATCH` | `/api/config` | Merge-patch configuration |
| `GET` | `/api/models` | List LLM models |
| `POST` | `/api/models` | Add a model |
| `PUT` | `/api/models/:index` | Update a model |
| `DELETE` | `/api/models/:index` | Delete a model |
| `POST` | `/api/models/default` | Set default model |
| `GET` | `/api/channels/catalog` | List supported channels |
| `GET` | `/api/channels/:name/config` | Get channel config |
| `PUT` | `/api/channels/:name/config` | Update channel config |
| `GET` | `/api/gateway/status` | Gateway process status |
| `POST` | `/api/gateway/start` | Start gateway |
| `POST` | `/api/gateway/stop` | Stop gateway |
| `POST` | `/api/gateway/restart` | Restart gateway |
| `GET` | `/api/gateway/logs` | Get log lines |
| `POST` | `/api/gateway/logs/clear` | Clear log buffer |
| `GET` | `/api/sessions` | List sessions |
| `GET` | `/api/sessions/:id` | Get session detail |
| `DELETE` | `/api/sessions/:id` | Delete session |
| `GET` | `/api/oauth/providers` | List OAuth providers |
| `POST` | `/api/oauth/login` | Start login flow |
| `POST` | `/api/oauth/logout` | Logout from provider |
| `GET` | `/api/skills` | List installed skills |
| `GET` | `/api/skills/:name` | Get skill detail |
| `GET` | `/api/skills/search` | Search skills |
| `POST` | `/api/skills/install` | Install a skill |
| `POST` | `/api/skills/:name/uninstall` | Uninstall a skill |
| `GET` | `/api/tools` | List registered tools |
| `PUT` | `/api/tools/:name/state` | Enable/disable a tool |
| `GET` | `/api/system/version` | Version info |
| `GET` | `/api/system/autostart` | Auto-start status |
| `GET` | `/api/system/launcher-config` | Launcher config |
| `PUT` | `/api/system/launcher-config` | Update launcher config |

---

## LLM Providers

Qubit supports 30+ LLM providers through a unified `ProviderAdapter` interface.

### Built-In Providers

| Provider | Models | Auth |
|----------|--------|------|
| **Anthropic** | Claude Opus, Sonnet, Haiku | API key |
| **OpenAI** | GPT-4o, GPT-4, o1, o3 | API key |
| **Google** | Gemini Pro, Ultra, Flash | API key |
| **OpenRouter** | 200+ models aggregated | API key |
| **Ollama** | Local models (Llama, Mistral, etc.) | None (local) |

### OpenAI-Compatible Providers

Any provider supporting the OpenAI API protocol works automatically:

- **DeepSeek** — DeepSeek-V3, DeepSeek-R1
- **Mistral** — Mistral Large, Codestral
- **Together AI** — 100+ open models
- **Fireworks AI** — Fast inference
- **Replicate** — Run any model
- **vLLM** — Self-hosted
- **sglang** — Self-hosted

### Model Configuration

```json
{
  "model_list": [
    {
      "model_name": "claude-sonnet",
      "model": "claude-sonnet-4-6",
      "api_key": "sk-ant-...",
      "enabled": true
    },
    {
      "model_name": "local-llama",
      "model": "llama3.3:70b",
      "api_base": "http://localhost:11434/v1",
      "enabled": true
    },
    {
      "model_name": "deepseek",
      "model": "deepseek-chat",
      "api_key": "sk-...",
      "api_base": "https://api.deepseek.com/v1",
      "enabled": true
    }
  ]
}
```

### Model Routing

The `ModelRouter` selects the best provider based on:

- Task complexity and token requirements
- Provider availability and rate limits
- Cost budget constraints (Arbiter system)
- User preferences and fallback chains

---

## Memory System

### LanceDB Vector Store

Qubit uses LanceDB for high-performance vector similarity search:

- **IVF-PQ ANN indexing** — Sub-millisecond search on millions of records
- **Semantic search** — Find relevant context by meaning, not keywords
- **Embedding cache** — Content-hash deduplication avoids redundant embeddings

### Semantic Dependency Graphs

File relationships are tracked through import/export analysis:

```typescript
// Qubit automatically builds:
// main.ts → imports → utils.ts → imports → config.ts
// Queries: "What depends on config.ts?" → [utils.ts, main.ts]
```

### E2EE Encrypted Sync

All memory is encrypted before leaving your machine:

1. **AES-256-GCM** encryption with per-record nonces
2. **12-word mnemonic** seed phrase for key recovery
3. **Zero-knowledge sync** — server stores ciphertext only
4. **Cross-device** sync via gateway relay

### Background Synthesis

During idle CPU cycles, background workers:

- Pre-index workspace files
- Pre-compute dependency graphs
- Generate embedding caches
- Update stale entries

---

## Ensemble Brain

The self-improvement pipeline unique to Qubit:

```
User Request
    │
    ▼
┌──────────┐
│  Worker   │  ← Primary LLM generates response
└────┬─────┘
     │
     ▼
┌──────────┐
│  Critic   │  ← Independent model evaluates quality
└────┬─────┘
     │ (if quality passes threshold)
     ▼
┌──────────┐
│ Distiller │  ← Extracts reusable Skill from successful interaction
└────┬─────┘
     │
     ▼
┌──────────┐
│ LanceDB  │  ← Skill stored for future use
└──────────┘
```

### Arbiter (Budget Governor)

The Arbiter controls which capabilities are available based on budget and latency:

| Layer | Capabilities | Gate |
|-------|-------------|------|
| **Layer 0** | Core tools (bash, file I/O, grep) | Always on |
| **Layer 1** | Skills, memory, web search | Budget > 10% |
| **Layer 2** | Agent spawning, cron | Budget > 20% |
| **Layer 3** | Ensemble Brain, learning | Budget > 30% |

### Self-Healing Skills

When a skill fails at runtime:

1. Error is captured with full stack trace
2. Repair agent spawns automatically
3. Skill code is patched and unit-tested
4. Version is bumped and re-registered
5. Original request is retried with fixed skill

---

## Security

### Permission System

6 permission modes control tool execution:

| Mode | Behavior |
|------|----------|
| `default` | Ask for approval on destructive operations |
| `acceptEdits` | Auto-approve file edits, ask for bash |
| `bypassPermissions` | No approval required (trusted environments) |
| `dontAsk` | Skip tools that would need approval |
| `plan` | Describe actions without executing |
| `auto` | ML classifier determines risk level |

### Credential Security

- API keys stored with **AES-256-GCM** encryption
- Key derivation via **PBKDF2** with 100K iterations
- Dashboard auth uses **HMAC-SHA256** cookies
- Constant-time comparison prevents timing attacks
- Path traversal protection on all file operations

### WASM Plugin Sandbox

Third-party plugins run in isolated WASM containers:

- **No file system access** — opaque handles only
- **No network access** — must use provided APIs
- **Resource limits** — CPU time, memory, call depth
- **No provider key access** — keys never enter sandbox

### Input Sanitization

- Session IDs: `id.replace(/[^a-zA-Z0-9_-]/g, '')`
- File paths: Validated against allowlists
- API body size: 1MB maximum
- JSON parsing: Strict validation with Zod schemas

---

## Deployment

### Single Binary Compilation

```bash
bun build --compile --target=bun-linux-x64 apps/qubit-cli/src/index.ts --outfile qubit
```

### Docker

```dockerfile
FROM oven/bun:1.3

WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile
RUN bun run build

EXPOSE 18789 18790
CMD ["bun", "run", "gateway"]
```

### Supported Platforms

| Platform | Architecture | Binary |
|----------|-------------|--------|
| Linux | x64 | `qubit-linux-x64` |
| Linux | ARM64 | `qubit-linux-arm64` |
| macOS | ARM64 (Apple Silicon) | `qubit-darwin-arm64` |
| macOS | x64 (Intel) | `qubit-darwin-x64` |
| Windows | x64 | `qubit-win-x64.exe` |

### OTA Updates

Qubit checks for updates automatically and can self-update:

```bash
qubit update          # Check and install update
qubit update --check  # Check only
```

---

## CLI Reference

### Core Commands

```bash
qubit                   # Start interactive agent
qubit "prompt here"     # One-shot query
qubit --model gpt-4o    # Use specific model
qubit --resume          # Resume last session
```

### Configuration

```bash
qubit config show       # Show current config
qubit config set key=value
qubit login             # Configure API keys
qubit model list        # List configured models
qubit model set-default <name>
```

### Gateway Management

```bash
qubit gateway start     # Start gateway
qubit gateway stop      # Stop gateway
qubit gateway status    # Check status
qubit gateway logs      # View logs
```

### Skill Management

```bash
qubit skills list       # List installed
qubit skills search "q" # Search registry
qubit skills install <name>
qubit skills uninstall <name>
```

### Diagnostics

```bash
qubit doctor            # Health checks (80+ checks)
qubit cost              # Show token usage & costs
qubit status            # System status
qubit version           # Version info
```

---

## API Reference

### QueryEngine

The main agent loop:

```typescript
import { QueryEngine } from '@qubit/core'

const engine = new QueryEngine({
  provider: anthropicProvider,
  tools: toolRegistry,
  costTracker: new CostTracker(),
})

for await (const effect of engine.query('Hello, world!')) {
  switch (effect.type) {
    case 'EmitTokens':
      process.stdout.write(effect.delta)
      break
    case 'CallTool':
      const result = await executeTool(effect)
      engine.submitToolResult(effect.id, result)
      break
    case 'Done':
      break
  }
}
```

### ToolRegistry

```typescript
import { ToolRegistry } from '@qubit/tools'

const registry = new ToolRegistry()
registry.register(bashTool)
registry.register(fileReadTool)

// Get all tool definitions for LLM
const definitions = registry.getDefinitions()

// Execute a tool
const result = await registry.execute('bash', { command: 'ls -la' })
```

### MemoryEngine

```typescript
import { MemoryEngine } from '@qubit/memory'

const memory = new MemoryEngine({ dbPath: '~/.qubit/memory.lance' })

// Store a memory
await memory.store({ content: 'User prefers Python', tags: ['preference'] })

// Semantic search
const results = await memory.search('programming language preference', { limit: 5 })
```

### LearningEngine

```typescript
import { LearningEngine } from '@qubit/learning'

const learning = new LearningEngine({
  queryFn: anthropicQuery,
  skillManager: new SkillManager(lanceDb),
  arbiter: new Arbiter(costTracker),
})

// Evaluate output quality
const verdict = await learning.evaluate(workerOutput)

// If high quality, distill into skill
if (verdict.pass) {
  const skill = await learning.distill(workerOutput, verdict)
}
```

---

## Development Guide

### Project Structure

```
qubit/
├── packages/
│   ├── core/           # Effect ADT, QueryEngine, CostTracker
│   ├── providers/      # 30+ LLM providers
│   ├── memory/         # LanceDB vector store, E2EE
│   ├── learning/       # Ensemble Brain, Arbiter
│   ├── tools/          # 130+ tool implementations
│   ├── gateway-core/   # Gateway-optimized core
│   ├── qubit-dev/      # VS Code extension (500+ components)
│   └── skills/         # Skill registry
├── apps/
│   ├── gateway-server/ # Multi-channel gateway + dashboard API
│   ├── qubit-cli/      # CLI entry point
│   └── web-ui/         # React dashboard
├── srcodes/            # Reference repos (read-only)
│   ├── openclaw/       # OpenClaw source
│   ├── claude-code-main/ # Claude Code source
│   ├── hermes-agent/   # Hermes source
│   └── picoclaw/       # Picoclaw source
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
2. **Tests before implementation** — TDD (co-located test files)
3. **Callback I/O** — No direct HTTP/FS in business logic
4. **srcodes traceability** — Implementations must cite source file

### Running Tests

```bash
bun test                                    # All tests
bun test packages/learning/                 # One package
bun test apps/gateway-server/src/dashboard/ # Dashboard tests
bun test packages/memory/src/dep-graph.test.ts  # Single file
```

### Type Checking

```bash
bunx tsc --noEmit packages/core/src/effect.ts  # Single file
bunx tsc --noEmit                                # Full project
```

---

## Troubleshooting

### Common Issues

**Bun crashes with Segfault on large test suites**

Known Bun v1.3.x issue when running 40+ test files simultaneously. Workaround:

```bash
# Run packages individually instead of all at once
bun test packages/learning/
bun test apps/gateway-server/
```

**"Cannot find module" errors**

```bash
pnpm install     # Reinstall dependencies
bun run build    # Rebuild packages
```

**Dashboard returns 401 Unauthorized**

Set the dashboard token and authenticate:

```bash
export QUBIT_DASHBOARD_TOKEN=your-token
# Then navigate to /launcher-login in the browser
```

**Gateway won't start**

Check port availability:

```bash
lsof -i :18789   # Check if port is in use
```

**Memory/LanceDB errors**

```bash
rm -rf ~/.qubit/memory.lance   # Reset memory store
```

### Diagnostics

```bash
qubit doctor    # Run 80+ health checks
qubit status    # System status overview
qubit cost      # Token usage & costs
```

---

## License & Attribution

Qubit is a commercial product. See LICENSE for terms.

Source repositories (read-only reference in `srcodes/`):

| Source | Origin |
|--------|--------|
| OpenClaw | Multi-channel gateway & plugin system |
| Claude Code | Tool framework & query engine |
| Hermes Agent | Skills, tools & gateway adapters |
| Picoclaw | Model routing & web dashboard |
