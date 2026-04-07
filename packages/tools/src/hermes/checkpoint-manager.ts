/**
 * Checkpoint Manager — Filesystem snapshots via shadow git repos (stub).
 *
 * Transcribed from srcodes/hermes-agent/tools/checkpoint_manager.py.
 * Creates automatic snapshots before file-mutating operations.
 * Uses a shadow git repo so no git state leaks into user projects.
 *
 * This is infrastructure, not an LLM-facing tool. Triggered transparently
 * before write_file/patch operations.
 *
 * TODO: Implement full shadow repo init, snapshot, and rollback logic.
 */

import { createHash } from 'node:crypto'
import { resolve, join } from 'node:path'

// ── Constants (from checkpoint_manager.py) ─────────────────────────────────

const DEFAULT_EXCLUDES = [
  'node_modules/', 'dist/', 'build/', '.env', '.env.*',
  '__pycache__/', '*.pyc', '.DS_Store', '*.log',
  '.cache/', '.next/', '.nuxt/', 'coverage/',
  '.pytest_cache/', '.venv/', 'venv/', '.git/',
]

const GIT_TIMEOUT_MS = 30_000
const MAX_FILES = 50_000

// ── Helpers ────────────────────────────────────────────────────────────────

function shadowRepoPath(baseDir: string, workingDir: string): string {
  const absPath = resolve(workingDir)
  const dirHash = createHash('sha256').update(absPath).digest('hex').slice(0, 16)
  return join(baseDir, dirHash)
}

// ── Checkpoint Manager ─────────────────────────────────────────────────────

export interface CheckpointInfo {
  id: string
  workingDir: string
  message: string
  timestamp: number
  fileCount: number
}

export class CheckpointManager {
  private baseDir: string

  constructor(baseDir: string) {
    this.baseDir = baseDir
  }

  /** Get the shadow repo path for a working directory. */
  getShadowPath(workingDir: string): string {
    return shadowRepoPath(this.baseDir, workingDir)
  }

  /** Create a checkpoint snapshot of the working directory. */
  async createCheckpoint(
    _workingDir: string,
    _message: string,
  ): Promise<CheckpointInfo | null> {
    // TODO: Initialize shadow git repo if needed, stage all files,
    //       commit with message. Use Bun.spawn for git subprocess calls.
    return null
  }

  /** List all checkpoints for a working directory. */
  async listCheckpoints(
    _workingDir: string,
  ): Promise<CheckpointInfo[]> {
    // TODO: Read git log from shadow repo.
    return []
  }

  /** Rollback to a specific checkpoint. */
  async rollback(
    _workingDir: string,
    _checkpointId: string,
  ): Promise<boolean> {
    // TODO: git checkout the specified commit in shadow repo,
    //       copy files back to working dir.
    return false
  }
}

export { DEFAULT_EXCLUDES, GIT_TIMEOUT_MS, MAX_FILES }
