#!/usr/bin/env bash
#
# sync-upstream.sh — Pull latest changes from upstream repos into Qubit's monorepo.
#
# This script rsync's the source directories from the upstream forks
# (openclaw, claude-code) into Qubit's package directories, then re-applies
# the branding patches.
#
# Usage:
#   ./scripts/sync-upstream.sh [openclaw|claude-code|all]
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

# ── Source Paths ─────────────────────────────────────────────────────────────

OPENCLAW_SRC="$ROOT_DIR/srcodes/openclaw/src/"
CLAUDE_SRC="$ROOT_DIR/srcodes/claude-code-main/src/"

GATEWAY_DEST="$ROOT_DIR/packages/gateway-core/src/"
QUBITDEV_DEST="$ROOT_DIR/packages/qubit-dev/src/"

# ── Colors ───────────────────────────────────────────────────────────────────

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
NC='\033[0m'

log()  { echo -e "${GREEN}[sync]${NC} $*"; }
warn() { echo -e "${YELLOW}[sync]${NC} $*"; }
err()  { echo -e "${RED}[sync]${NC} $*" >&2; }

# ── Sync Functions ───────────────────────────────────────────────────────────

sync_openclaw() {
  log "Syncing OpenClaw → packages/gateway-core/"
  if [[ ! -d "$OPENCLAW_SRC" ]]; then
    err "OpenClaw source not found at $OPENCLAW_SRC"
    return 1
  fi

  rsync -a --delete \
    --exclude='node_modules' \
    --exclude='.git' \
    --exclude='dist' \
    --exclude='.turbo' \
    "$OPENCLAW_SRC" "$GATEWAY_DEST"

  local count
  count=$(find "$GATEWAY_DEST" -type f | wc -l)
  log "Copied $count files"

  # Re-apply branding patches
  log "Applying branding patches..."
  find "$GATEWAY_DEST" -type f \( -name '*.ts' -o -name '*.tsx' \) -print0 | xargs -0 sed -i \
    -e 's|@mariozechner/pi-agent-core|@qubit/gateway-core|g' \
    -e 's|@mariozechner/pi-ai/oauth|@qubit/providers/oauth|g' \
    -e 's|@mariozechner/pi-ai/openai-completions|@qubit/providers/openai-completions|g' \
    -e 's|@mariozechner/pi-ai|@qubit/providers|g' \
    -e 's|@mariozechner/pi-coding-agent|@qubit/qubit-dev|g' \
    -e 's|@mariozechner/pi-tui|@qubit/tui|g' \
    -e 's|@mariozechner/|@qubit/|g' \
    -e 's/pi-agent-core/qubit-gateway-core/g' \
    -e 's/pi-agent/qubit/g' \
    -e 's/moltbot/qubit/g' \
    -e 's/Pi SDK/Qubit SDK/g' \
    -e 's/Pi Agent/Qubit Agent/g'

  local remaining
  remaining=$(grep -rl "@mariozechner\|pi-agent\|moltbot" "$GATEWAY_DEST" 2>/dev/null | wc -l)
  if [[ "$remaining" -gt 0 ]]; then
    warn "$remaining files still contain old branding"
  else
    log "Branding patches applied cleanly"
  fi
}

sync_claude_code() {
  log "Syncing Claude Code → packages/qubit-dev/"
  if [[ ! -d "$CLAUDE_SRC" ]]; then
    err "Claude Code source not found at $CLAUDE_SRC"
    return 1
  fi

  rsync -a --delete \
    --exclude='node_modules' \
    --exclude='.git' \
    --exclude='dist' \
    --exclude='.turbo' \
    "$CLAUDE_SRC" "$QUBITDEV_DEST"

  local count
  count=$(find "$QUBITDEV_DEST" -type f | wc -l)
  log "Copied $count files"

  # Re-apply branding patches
  log "Applying branding patches..."
  find "$QUBITDEV_DEST" -type f \( -name '*.ts' -o -name '*.tsx' \) -print0 | xargs -0 sed -i \
    -e 's/"Claude Code"/"Qubit Dev"/g' \
    -e 's/Claude Code/Qubit Dev/g' \
    -e 's/claude-code/qubit-dev/g' \
    -e 's/claude_code/qubit_dev/g' \
    -e 's/claudeCode/qubitDev/g' \
    -e 's/ClaudeCode/QubitDev/g' \
    -e 's/CLAUDE_CODE/QUBIT_DEV/g'

  local remaining
  remaining=$(grep -rcl '"Claude Code"\|claude-code\|claude_code\|claudeCode\|CLAUDE_CODE\|ClaudeCode' "$QUBITDEV_DEST" 2>/dev/null | wc -l)
  if [[ "$remaining" -gt 0 ]]; then
    warn "$remaining files still contain old branding"
  else
    log "Branding patches applied cleanly"
  fi
}

# ── Main ─────────────────────────────────────────────────────────────────────

case "${1:-all}" in
  openclaw)
    sync_openclaw
    ;;
  claude-code|claude)
    sync_claude_code
    ;;
  all)
    sync_openclaw
    sync_claude_code
    ;;
  *)
    err "Unknown target: $1"
    echo "Usage: $0 [openclaw|claude-code|all]"
    exit 1
    ;;
esac

log "Sync complete!"
