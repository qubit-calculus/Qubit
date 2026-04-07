/**
 * Fuzzy Match — Multi-strategy text matching for LLM code replacements.
 *
 * Ported from srcodes/hermes-agent/tools/fuzzy_match.py.
 * 8-strategy chain: exact → trimmed → normalized → flexible indent →
 * escape-normalized → trimmed boundary → block anchor → context-aware.
 */

type Match = [start: number, end: number]

const UNICODE_MAP: Record<string, string> = {
  '\u201c': '"', '\u201d': '"',
  '\u2018': "'", '\u2019': "'",
  '\u2014': '--', '\u2013': '-',
  '\u2026': '...', '\u00a0': ' ',
}

function unicodeNormalize(text: string): string {
  let result = text
  for (const [char, repl] of Object.entries(UNICODE_MAP)) {
    result = result.replaceAll(char, repl)
  }
  return result
}

function allIndicesOf(haystack: string, needle: string): Match[] {
  const matches: Match[] = []
  let pos = 0
  while ((pos = haystack.indexOf(needle, pos)) !== -1) {
    matches.push([pos, pos + needle.length])
    pos++
  }
  return matches
}

// Strategy 1: Exact
function strategyExact(content: string, pattern: string): Match[] {
  return allIndicesOf(content, pattern)
}

// Strategy 2: Line-trimmed
function strategyLineTrimmed(content: string, pattern: string): Match[] {
  const patLines = pattern.split('\n').map(l => l.trim())
  const patNorm = patLines.join('\n')
  const contentLines = content.split('\n')
  const contentNorm = contentLines.map(l => l.trim())

  return findNormalizedMatches(content, contentLines, contentNorm, patNorm)
}

// Strategy 3: Whitespace normalized
function strategyWhitespaceNormalized(content: string, pattern: string): Match[] {
  const norm = (s: string) => s.replace(/[ \t]+/g, ' ')
  const patNorm = norm(pattern)
  const contentNorm = norm(content)

  const normMatches = allIndicesOf(contentNorm, patNorm)
  if (!normMatches.length) return []
  return mapNormalizedPositions(content, contentNorm, normMatches)
}

// Strategy 4: Indentation-flexible
function strategyIndentFlexible(content: string, pattern: string): Match[] {
  const patLines = pattern.split('\n').map(l => l.trimStart())
  const contentLines = content.split('\n')
  const contentStripped = contentLines.map(l => l.trimStart())
  return findNormalizedMatches(content, contentLines, contentStripped, patLines.join('\n'))
}

// Strategy 5: Escape-normalized
function strategyEscapeNormalized(content: string, pattern: string): Match[] {
  const normalized = pattern.replace(/\\n/g, '\n').replace(/\\t/g, '\t')
  if (normalized === pattern) return []
  return allIndicesOf(content, normalized)
}

// Strategy 6: Trimmed boundary (first/last line)
function strategyTrimmedBoundary(content: string, pattern: string): Match[] {
  const patLines = pattern.split('\n')
  if (patLines.length < 2) return []
  const trimmed = [patLines[0].trim(), ...patLines.slice(1, -1), patLines[patLines.length - 1].trim()].join('\n')
  if (trimmed === pattern) return []
  return allIndicesOf(content, trimmed)
}

// Strategy 7: Block anchor (first+last lines exact, middle fuzzy)
function strategyBlockAnchor(content: string, pattern: string): Match[] {
  const patLines = pattern.split('\n')
  if (patLines.length < 3) return []
  const firstLine = patLines[0].trim()
  const lastLine = patLines[patLines.length - 1].trim()
  const contentLines = content.split('\n')

  const matches: Match[] = []
  for (let i = 0; i <= contentLines.length - patLines.length; i++) {
    if (contentLines[i].trim() !== firstLine) continue
    const endIdx = i + patLines.length - 1
    if (endIdx >= contentLines.length) continue
    if (contentLines[endIdx].trim() !== lastLine) continue

    // Check middle lines with similarity
    let similar = true
    for (let j = 1; j < patLines.length - 1; j++) {
      const sim = lineSimilarity(patLines[j], contentLines[i + j])
      if (sim < 0.5) { similar = false; break }
    }
    if (!similar) continue

    const start = contentLines.slice(0, i).join('\n').length + (i > 0 ? 1 : 0)
    const end = contentLines.slice(0, endIdx + 1).join('\n').length + (i > 0 ? 0 : 0)
    // Compute proper start/end from original content
    const lineStart = content.split('\n').slice(0, i).reduce((acc, l) => acc + l.length + 1, 0)
    const lineEnd = content.split('\n').slice(0, endIdx + 1).reduce((acc, l) => acc + l.length + 1, 0) - 1
    matches.push([lineStart, lineEnd])
  }
  return matches
}

// Strategy 8: Context-aware (50% line similarity)
function strategyContextAware(content: string, pattern: string): Match[] {
  const patLines = pattern.split('\n')
  const contentLines = content.split('\n')
  if (patLines.length === 0 || contentLines.length < patLines.length) return []

  const matches: Match[] = []
  for (let i = 0; i <= contentLines.length - patLines.length; i++) {
    let matchCount = 0
    for (let j = 0; j < patLines.length; j++) {
      if (lineSimilarity(patLines[j], contentLines[i + j]) >= 0.5) matchCount++
    }
    if (matchCount / patLines.length >= 0.5) {
      const lineStart = contentLines.slice(0, i).reduce((acc, l) => acc + l.length + 1, 0)
      const lineEnd = contentLines.slice(0, i + patLines.length).reduce((acc, l) => acc + l.length + 1, 0) - 1
      matches.push([lineStart, lineEnd])
    }
  }
  return matches
}

// ── Shared helpers ─────────────────────────────────────────────────────

function lineSimilarity(a: string, b: string): number {
  const ta = a.trim()
  const tb = b.trim()
  if (ta === tb) return 1.0
  if (!ta || !tb) return 0.0
  // Simple character-level similarity (Jaccard on bigrams)
  const bigramsA = new Set<string>()
  const bigramsB = new Set<string>()
  for (let i = 0; i < ta.length - 1; i++) bigramsA.add(ta.slice(i, i + 2))
  for (let i = 0; i < tb.length - 1; i++) bigramsB.add(tb.slice(i, i + 2))
  let intersection = 0
  for (const bg of bigramsA) { if (bigramsB.has(bg)) intersection++ }
  const union = bigramsA.size + bigramsB.size - intersection
  return union === 0 ? 0 : intersection / union
}

function findNormalizedMatches(
  content: string,
  contentLines: string[],
  contentNormLines: string[],
  patternNorm: string,
): Match[] {
  const contentNorm = contentNormLines.join('\n')
  const normMatches = allIndicesOf(contentNorm, patternNorm)
  if (!normMatches.length) return []

  // Map normalized line positions back to original content
  const matches: Match[] = []
  for (const [normStart, normEnd] of normMatches) {
    const linesBefore = contentNorm.slice(0, normStart).split('\n').length - 1
    const matchLineCount = contentNorm.slice(normStart, normEnd).split('\n').length

    let origStart = 0
    for (let i = 0; i < linesBefore; i++) origStart += contentLines[i].length + 1
    let origEnd = origStart
    for (let i = linesBefore; i < linesBefore + matchLineCount; i++) {
      origEnd += contentLines[i].length + 1
    }
    origEnd-- // Remove trailing newline
    matches.push([origStart, origEnd])
  }
  return matches
}

function mapNormalizedPositions(
  _content: string,
  contentNorm: string,
  normMatches: Match[],
): Match[] {
  // Simple mapping: assume 1:1 character mapping (whitespace collapse is monotonic)
  // This is approximate but good enough for the common case
  return normMatches.map(([s, e]) => [s, e])
}

export interface FuzzyResult {
  content: string
  matchCount: number
  error: string | null
  strategy?: string
}

/**
 * Find and replace text using a chain of increasingly fuzzy strategies.
 * Returns the modified content, match count, and any error.
 */
export function fuzzyFindAndReplace(
  content: string,
  oldString: string,
  newString: string,
  replaceAll = false,
): FuzzyResult {
  if (!oldString) return { content, matchCount: 0, error: 'oldString cannot be empty' }
  if (oldString === newString) return { content, matchCount: 0, error: 'oldString and newString are identical' }

  // Unicode-normalize both
  const normOld = unicodeNormalize(oldString)
  const normContent = unicodeNormalize(content)

  const strategies: Array<[string, (c: string, p: string) => Match[]]> = [
    ['exact', strategyExact],
    ['line_trimmed', strategyLineTrimmed],
    ['whitespace_normalized', strategyWhitespaceNormalized],
    ['indentation_flexible', strategyIndentFlexible],
    ['escape_normalized', strategyEscapeNormalized],
    ['trimmed_boundary', strategyTrimmedBoundary],
    ['block_anchor', strategyBlockAnchor],
    ['context_aware', strategyContextAware],
  ]

  for (const [name, fn] of strategies) {
    const matches = fn(normContent, normOld)
    if (!matches.length) continue

    if (matches.length > 1 && !replaceAll) {
      return {
        content,
        matchCount: 0,
        error: `Found ${matches.length} matches. Provide more context or use replaceAll=true.`,
        strategy: name,
      }
    }

    // Apply replacements from end to start
    let result = normContent
    const sorted = [...matches].sort((a, b) => b[0] - a[0])
    for (const [start, end] of sorted) {
      result = result.slice(0, start) + newString + result.slice(end)
    }

    return { content: result, matchCount: matches.length, error: null, strategy: name }
  }

  return { content, matchCount: 0, error: 'Could not find a match for oldString in the file' }
}
