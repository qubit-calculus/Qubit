# Qubit

Qubit is a self-owned commercial AI agent.
Its coding-focused CLI product surface is called Qubit Dev.

## Development Setup

```bash
pnpm install
pnpm build
pnpm onboard
pnpm gateway       # Start WS gateway on port 18789
pnpm agent         # Interactive agent CLI
```

## Package overview

| Package | Description |
|---|---|
| `@qubit/core` | QueryEngine, Tool base types, cost tracking |
| `@qubit/tools` | 40+ agent tools (Bash, File, Grep, Web, MCP…) |
| `@qubit/providers` | 30+ LLM providers + smart model routing |
| `@qubit/gateway` | WebSocket control plane (OpenClaw-compatible) |
| `@qubit/channels` | 25+ messaging channel adapters |
| `@qubit/skills` | Skills platform + ClawHub registry |
| `@qubit/memory` | Persistent memory + FTS5 session search |
| `@qubit/learning` | Self-improving skill creation loop |
| `@qubit/cron` | Cron + webhook automation |
| `@qubit/commands` | 50+ slash commands |
| `@qubit/cli` | Qubit Dev CLI entrypoint |
| `gateway-server` (app) | Gateway process entrypoint |
| `control-ui` (app) | Web control UI |

## OpenClaw Ecosystem Compatibility

Qubit is fully compatible with the OpenClaw ecosystem:
- ClawHub skills (`SKILL.md` format)
- `AGENTS.md` workspace files
- `SOUL.md` persona files
- OpenClaw migration: `qubit claw migrate`
