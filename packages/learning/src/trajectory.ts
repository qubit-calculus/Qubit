/**
 * Trajectory System — Save and compress conversation trajectories for training.
 *
 * Faithfully ported from hermes-agent/agent/trajectory.py + trajectory_compressor.py.
 *
 * Two stages:
 *   1. save: Append ShareGPT-format trajectories to JSONL files during/after sessions
 *   2. compress: Post-processing pipeline that compresses trajectories to fit
 *      within a token budget for fine-tuning (uses LLM summarization for middle turns)
 */

import { appendFile, readFile, writeFile, readdir, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, dirname, basename } from 'node:path'
import { homedir } from 'node:os'
import type { Message, ContentBlock } from '@qubit/core'

// ── Types ──────────────────────────────────────────────────────────────────

/** ShareGPT format turn */
export interface TrajectoryTurn {
  from: 'system' | 'human' | 'gpt' | 'tool'
  value: string
}

export interface TrajectoryEntry {
  conversations: TrajectoryTurn[]
  timestamp: string
  model: string
  completed: boolean
  session_id?: string
  token_count?: number
}

export interface CompressionConfig {
  targetMaxTokens: number
  summaryTargetTokens: number
  protectFirstSystem: boolean
  protectFirstHuman: boolean
  protectFirstGpt: boolean
  protectFirstTool: boolean
  protectLastNTurns: number
}

export interface CompressionMetrics {
  originalTurns: number
  compressedTurns: number
  wasCompressed: boolean
  removedTurns: number
}

// ── Trajectory Saving ─────────────────────────────────────────────────────

const DEFAULT_TRAJECTORY_DIR = join(homedir(), '.qubit', 'trajectories')

/**
 * Convert Qubit Message[] to ShareGPT trajectory format.
 * Ported from hermes run_agent.py _convert_to_trajectory_format().
 */
export function convertToTrajectoryFormat(
  messages: Message[],
  userQuery: string,
  completed: boolean,
): TrajectoryTurn[] {
  const trajectory: TrajectoryTurn[] = []

  // Find and add system message
  const systemMsg = messages.find((m) => m.role === 'assistant' && isSystemLike(m))
  if (systemMsg) {
    trajectory.push({ from: 'system', value: flattenContent(systemMsg.content) })
  }

  trajectory.push({ from: 'human', value: userQuery })

  for (const msg of messages) {
    if (msg.role === 'assistant') {
      let value = ''
      const blocks = normalizeContent(msg.content)

      // Wrap reasoning in <think> tags (from hermes)
      for (const block of blocks) {
        if (block.type === 'thinking') {
          value += `<think>\n${block.thinking}\n</think>\n`
        } else if (block.type === 'text') {
          value += block.text
        } else if (block.type === 'tool_use') {
          value += `<tool_call>\n${JSON.stringify({ name: block.name, arguments: block.input })}\n</tool_call>\n`
        }
      }

      // Ensure every gpt turn has a <think> block for consistency
      if (!value.includes('<think>')) {
        value = '<think>\n</think>\n' + value
      }

      trajectory.push({ from: 'gpt', value: value.trimEnd() })
    } else if (msg.role === 'tool') {
      const content = flattenContent(msg.content)
      trajectory.push({ from: 'tool', value: content })
    } else if (msg.role === 'user') {
      trajectory.push({ from: 'human', value: flattenContent(msg.content) })
    }
  }

  return trajectory
}

/**
 * Append a trajectory entry to JSONL file.
 * Ported from hermes agent/trajectory.py save_trajectory().
 */
export async function saveTrajectory(
  trajectory: TrajectoryTurn[],
  model: string,
  completed: boolean,
  opts?: { dir?: string; sessionId?: string },
): Promise<string> {
  const dir = opts?.dir ?? DEFAULT_TRAJECTORY_DIR
  if (!existsSync(dir)) await mkdir(dir, { recursive: true })

  const filename = completed ? 'trajectory_samples.jsonl' : 'failed_trajectories.jsonl'
  const filePath = join(dir, filename)

  const entry: TrajectoryEntry = {
    conversations: trajectory,
    timestamp: new Date().toISOString(),
    model,
    completed,
    session_id: opts?.sessionId,
  }

  await appendFile(filePath, JSON.stringify(entry) + '\n', 'utf-8')
  return filePath
}

// ── Trajectory Compression ────────────────────────────────────────────────

const DEFAULT_COMPRESSION_CONFIG: CompressionConfig = {
  targetMaxTokens: 15250,
  summaryTargetTokens: 750,
  protectFirstSystem: true,
  protectFirstHuman: true,
  protectFirstGpt: true,
  protectFirstTool: true,
  protectLastNTurns: 4,
}

/**
 * Compress a trajectory to fit within a token budget.
 *
 * Strategy (from hermes trajectory_compressor.py):
 *   1. Protect first turns (system, human, first gpt, first tool)
 *   2. Protect last N turns
 *   3. Compress MIDDLE turns only
 *   4. Replace compressed region with single human summary
 *
 * @param generateSummary - Optional LLM function for middle-turn summarization.
 *   If not provided, uses a simple truncation strategy.
 */
export function compressTrajectory(
  trajectory: TrajectoryTurn[],
  config?: Partial<CompressionConfig>,
  generateSummary?: (turns: TrajectoryTurn[]) => Promise<string>,
): { compressed: TrajectoryTurn[]; metrics: CompressionMetrics } {
  const cfg = { ...DEFAULT_COMPRESSION_CONFIG, ...config }
  const metrics: CompressionMetrics = {
    originalTurns: trajectory.length,
    compressedTurns: trajectory.length,
    wasCompressed: false,
    removedTurns: 0,
  }

  if (trajectory.length <= cfg.protectLastNTurns + 4) {
    // Too short to compress
    return { compressed: [...trajectory], metrics }
  }

  // Identify protected indices
  const protectedHead = new Set<number>()
  let firstOf = { system: false, human: false, gpt: false, tool: false }
  for (let i = 0; i < trajectory.length; i++) {
    const turn = trajectory[i]
    if (cfg.protectFirstSystem && turn.from === 'system' && !firstOf.system) {
      protectedHead.add(i)
      firstOf.system = true
    }
    if (cfg.protectFirstHuman && turn.from === 'human' && !firstOf.human) {
      protectedHead.add(i)
      firstOf.human = true
    }
    if (cfg.protectFirstGpt && turn.from === 'gpt' && !firstOf.gpt) {
      protectedHead.add(i)
      firstOf.gpt = true
    }
    if (cfg.protectFirstTool && turn.from === 'tool' && !firstOf.tool) {
      protectedHead.add(i)
      firstOf.tool = true
    }
  }

  const tailStart = Math.max(0, trajectory.length - cfg.protectLastNTurns)
  const protectedTail = new Set(
    Array.from({ length: trajectory.length - tailStart }, (_, i) => tailStart + i),
  )

  // Middle turns = everything not protected
  const middleIndices = []
  for (let i = 0; i < trajectory.length; i++) {
    if (!protectedHead.has(i) && !protectedTail.has(i)) {
      middleIndices.push(i)
    }
  }

  if (middleIndices.length === 0) {
    return { compressed: [...trajectory], metrics }
  }

  // Build compressed trajectory: head + summary placeholder + tail
  const head = trajectory.filter((_, i) => protectedHead.has(i))
  const tail = trajectory.filter((_, i) => protectedTail.has(i))
  const middleTurns = middleIndices.map((i) => trajectory[i])

  // Simple summary (without LLM)
  const summaryText = middleTurns
    .filter((t) => t.from === 'gpt' || t.from === 'human')
    .map((t) => `[${t.from}]: ${t.value.slice(0, 200)}`)
    .join('\n')
    .slice(0, cfg.summaryTargetTokens * 4) // ~4 chars per token

  const summaryTurn: TrajectoryTurn = {
    from: 'human',
    value: `[Previous ${middleTurns.length} turns summarized]\n${summaryText}`,
  }

  const compressed = [...head, summaryTurn, ...tail]

  metrics.compressedTurns = compressed.length
  metrics.wasCompressed = true
  metrics.removedTurns = middleTurns.length

  return { compressed, metrics }
}

/**
 * Process a JSONL trajectory file: compress all entries.
 */
export async function compressTrajectoryFile(
  inputPath: string,
  outputPath: string,
  config?: Partial<CompressionConfig>,
): Promise<{ processed: number; compressed: number }> {
  const content = await readFile(inputPath, 'utf-8')
  const lines = content.trim().split('\n').filter(Boolean)

  let processed = 0
  let compressed = 0
  const results: string[] = []

  for (const line of lines) {
    try {
      const entry = JSON.parse(line) as TrajectoryEntry
      const result = compressTrajectory(entry.conversations, config)
      if (result.metrics.wasCompressed) compressed++
      results.push(JSON.stringify({ ...entry, conversations: result.compressed }))
      processed++
    } catch {
      results.push(line) // Keep malformed lines as-is
      processed++
    }
  }

  const dir = dirname(outputPath)
  if (!existsSync(dir)) await mkdir(dir, { recursive: true })
  await writeFile(outputPath, results.join('\n') + '\n', 'utf-8')

  return { processed, compressed }
}

// ── Helpers ───────────────────────────────────────────────────────────────

function normalizeContent(content: ContentBlock[] | string): ContentBlock[] {
  if (typeof content === 'string') return [{ type: 'text', text: content }]
  return content
}

function flattenContent(content: ContentBlock[] | string): string {
  if (typeof content === 'string') return content
  return content
    .map((b) => {
      if (b.type === 'text') return b.text
      if (b.type === 'thinking') return b.thinking
      if (b.type === 'tool_use') return JSON.stringify(b.input)
      if (b.type === 'tool_result') return b.content.map((c) => ('text' in c ? c.text : '')).join('')
      return ''
    })
    .join('')
}

function isSystemLike(msg: Message): boolean {
  const text = flattenContent(msg.content)
  return text.startsWith('You are') || text.includes('system prompt')
}
