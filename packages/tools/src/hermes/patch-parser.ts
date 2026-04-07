/**
 * V4A Patch Format Parser — Parse and apply V4A patches.
 *
 * Ported from srcodes/hermes-agent/tools/patch_parser.py.
 * V4A format: Update/Add/Delete/Move file operations used by
 * coding agents (codex/cline format).
 */

export enum OperationType {
  ADD = 'add',
  UPDATE = 'update',
  DELETE = 'delete',
  MOVE = 'move',
}

export interface HunkLine {
  prefix: ' ' | '-' | '+'
  content: string
}

export interface Hunk {
  contextHint: string | null
  lines: HunkLine[]
}

export interface PatchOperation {
  operation: OperationType
  filePath: string
  newPath: string | null
  hunks: Hunk[]
  content: string | null
}

export interface ParseResult {
  operations: PatchOperation[]
  error: string | null
}

/** Parse a V4A format patch string into operations. */
export function parseV4aPatch(patchContent: string): ParseResult {
  const lines = patchContent.split('\n')
  const operations: PatchOperation[] = []

  let startIdx = -1
  let endIdx = lines.length

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('*** Begin Patch') || lines[i].includes('***Begin Patch')) {
      startIdx = i
    } else if (lines[i].includes('*** End Patch') || lines[i].includes('***End Patch')) {
      endIdx = i
      break
    }
  }

  let currentOp: PatchOperation | null = null
  let currentHunk: Hunk | null = null

  const finalizeOp = () => {
    if (currentOp) {
      if (currentHunk && currentHunk.lines.length > 0) {
        currentOp.hunks.push(currentHunk)
      }
      operations.push(currentOp)
    }
  }

  for (let i = startIdx + 1; i < endIdx; i++) {
    const line = lines[i]

    const updateMatch = line.match(/^\*\*\*\s*Update\s+File:\s*(.+)/)
    const addMatch = line.match(/^\*\*\*\s*Add\s+File:\s*(.+)/)
    const deleteMatch = line.match(/^\*\*\*\s*Delete\s+File:\s*(.+)/)
    const moveMatch = line.match(/^\*\*\*\s*Move\s+File:\s*(.+?)\s*->\s*(.+)/)

    if (updateMatch) {
      finalizeOp()
      currentOp = { operation: OperationType.UPDATE, filePath: updateMatch[1].trim(), newPath: null, hunks: [], content: null }
      currentHunk = null
    } else if (addMatch) {
      finalizeOp()
      currentOp = { operation: OperationType.ADD, filePath: addMatch[1].trim(), newPath: null, hunks: [], content: null }
      currentHunk = { contextHint: null, lines: [] }
    } else if (deleteMatch) {
      finalizeOp()
      currentOp = { operation: OperationType.DELETE, filePath: deleteMatch[1].trim(), newPath: null, hunks: [], content: null }
      operations.push(currentOp)
      currentOp = null
      currentHunk = null
    } else if (moveMatch) {
      finalizeOp()
      currentOp = { operation: OperationType.MOVE, filePath: moveMatch[1].trim(), newPath: moveMatch[2].trim(), hunks: [], content: null }
      operations.push(currentOp)
      currentOp = null
      currentHunk = null
    } else if (currentOp) {
      // Context hint
      const hintMatch = line.match(/^@@\s*(.*?)\s*@@/)
      if (hintMatch) {
        if (currentHunk && currentHunk.lines.length > 0) {
          currentOp.hunks.push(currentHunk)
        }
        currentHunk = { contextHint: hintMatch[1] || null, lines: [] }
        continue
      }

      // Hunk lines
      if (!currentHunk) currentHunk = { contextHint: null, lines: [] }
      if (line.startsWith('+') || line.startsWith('-') || line.startsWith(' ')) {
        currentHunk.lines.push({
          prefix: line[0] as ' ' | '-' | '+',
          content: line.slice(1),
        })
      }
    }
  }

  finalizeOp()
  return { operations, error: null }
}

/** Apply V4A operations to files via a file operations interface. */
export async function applyV4aOperations(
  operations: PatchOperation[],
  fileOps: {
    readFile: (path: string) => Promise<string>
    writeFile: (path: string, content: string) => Promise<void>
    deleteFile: (path: string) => Promise<void>
    moveFile: (from: string, to: string) => Promise<void>
  },
): Promise<{ applied: number; errors: string[] }> {
  let applied = 0
  const errors: string[] = []

  for (const op of operations) {
    try {
      switch (op.operation) {
        case OperationType.DELETE:
          await fileOps.deleteFile(op.filePath)
          applied++
          break

        case OperationType.MOVE:
          await fileOps.moveFile(op.filePath, op.newPath!)
          applied++
          break

        case OperationType.ADD: {
          const addedLines = op.hunks
            .flatMap(h => h.lines)
            .filter(l => l.prefix === '+')
            .map(l => l.content)
          await fileOps.writeFile(op.filePath, addedLines.join('\n'))
          applied++
          break
        }

        case OperationType.UPDATE: {
          let content = await fileOps.readFile(op.filePath)
          for (const hunk of op.hunks) {
            const oldLines = hunk.lines.filter(l => l.prefix === ' ' || l.prefix === '-').map(l => l.content)
            const newLines = hunk.lines.filter(l => l.prefix === ' ' || l.prefix === '+').map(l => l.content)
            const search = oldLines.join('\n')
            const replacement = newLines.join('\n')
            if (content.includes(search)) {
              content = content.replace(search, replacement)
            } else {
              errors.push(`Hunk failed to apply in ${op.filePath}`)
            }
          }
          await fileOps.writeFile(op.filePath, content)
          applied++
          break
        }
      }
    } catch (err) {
      errors.push(`${op.operation} ${op.filePath}: ${String(err)}`)
    }
  }

  return { applied, errors }
}
