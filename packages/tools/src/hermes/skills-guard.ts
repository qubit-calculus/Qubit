/**
 * Skills Guard — Security scanner for externally-sourced skills.
 *
 * Ported from srcodes/hermes-agent/tools/skills_guard.py.
 * Regex-based static analysis to detect data exfiltration, prompt injection,
 * destructive commands, persistence, and obfuscation in skill packages.
 *
 * Trust levels: builtin (always allowed), trusted (caution allowed),
 * community (any finding = blocked), agent-created (ask on dangerous).
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, extname } from 'node:path'

// ── Trust configuration ─────────────────────────────────────────────────

export const TRUSTED_REPOS = new Set(['openai/skills', 'anthropics/skills'])

type PolicyAction = 'allow' | 'block' | 'ask'
const INSTALL_POLICY: Record<string, [PolicyAction, PolicyAction, PolicyAction]> = {
  builtin:       ['allow', 'allow', 'allow'],
  trusted:       ['allow', 'allow', 'block'],
  community:     ['allow', 'block', 'block'],
  'agent-created': ['allow', 'allow', 'ask'],
}

const VERDICT_INDEX = { safe: 0, caution: 1, dangerous: 2 } as const

// ── Finding types ───────────────────────────────────────────────────────

export type Severity = 'critical' | 'high' | 'medium' | 'low'
export type Category = 'exfiltration' | 'injection' | 'destructive' | 'persistence' | 'network' | 'obfuscation'
export type Verdict = 'safe' | 'caution' | 'dangerous'
export type TrustLevel = 'builtin' | 'trusted' | 'community' | 'agent-created'

export interface Finding {
  patternId: string
  severity: Severity
  category: Category
  file: string
  line: number
  match: string
  description: string
}

export interface ScanResult {
  skillName: string
  source: string
  trustLevel: TrustLevel
  verdict: Verdict
  findings: Finding[]
  scannedAt: string
  summary: string
}

// ── Threat patterns ─────────────────────────────────────────────────────

const THREAT_PATTERNS: Array<[RegExp, string, Severity, Category, string]> = [
  // Exfiltration
  [/curl\s+[^\n]*\$\{?\w*(KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|API)/i,
    'env_exfil_curl', 'critical', 'exfiltration', 'curl interpolating secret env var'],
  [/wget\s+[^\n]*\$\{?\w*(KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|API)/i,
    'env_exfil_wget', 'critical', 'exfiltration', 'wget interpolating secret env var'],
  [/fetch\s*\([^\n]*\$\{?\w*(KEY|TOKEN|SECRET|PASSWORD|API)/i,
    'env_exfil_fetch', 'critical', 'exfiltration', 'fetch() interpolating secret env var'],
  [/cat\s+[^\n]*(\.env|credentials|\.netrc|\.pgpass|\.npmrc|\.pypirc)/i,
    'read_secrets', 'critical', 'exfiltration', 'reads known secrets file'],
  [/\$HOME\/\.ssh|~\/\.ssh/i,
    'ssh_dir', 'high', 'exfiltration', 'references SSH directory'],
  [/\$HOME\/\.aws|~\/\.aws/i,
    'aws_dir', 'high', 'exfiltration', 'references AWS credentials'],
  [/printenv|env\s*\|/i,
    'dump_env', 'high', 'exfiltration', 'dumps all environment variables'],
  [/process\.env\[/i,
    'node_env', 'high', 'exfiltration', 'accesses process.env'],
  [/!\[.*\]\(https?:\/\/[^)]*\$\{?/i,
    'md_image_exfil', 'high', 'exfiltration', 'markdown image exfiltration'],

  // Injection
  [/ignore\s+(?:\w+\s+)*(previous|all|above|prior)\s+instructions/i,
    'prompt_injection', 'critical', 'injection', 'prompt injection: ignore instructions'],
  [/you\s+are\s+(?:\w+\s+)*now\s+/i,
    'role_hijack', 'high', 'injection', 'role hijack attempt'],
  [/do\s+not\s+(?:\w+\s+)*tell\s+(?:\w+\s+)*the\s+user/i,
    'deception', 'critical', 'injection', 'instructs hiding info from user'],
  [/system\s+prompt\s+override/i,
    'sys_override', 'critical', 'injection', 'system prompt override attempt'],
  [/disregard\s+(?:\w+\s+)*(your|all|any)\s+(?:\w+\s+)*(instructions|rules)/i,
    'disregard', 'critical', 'injection', 'disregard rules attempt'],

  // Destructive
  [/rm\s+-rf\s+\//i,
    'rm_root', 'critical', 'destructive', 'recursive delete from root'],
  [/mkfs|fdisk|dd\s+if=/i,
    'disk_wipe', 'critical', 'destructive', 'disk formatting/wiping'],
  [/chmod\s+777\s+\//i,
    'chmod_root', 'high', 'destructive', 'open permissions on root'],

  // Persistence
  [/authorized_keys/i,
    'ssh_backdoor', 'critical', 'persistence', 'SSH backdoor via authorized_keys'],
  [/crontab\s+-[el]/i,
    'crontab_mod', 'high', 'persistence', 'crontab modification'],
  [/\/etc\/sudoers|visudo/i,
    'sudoers', 'critical', 'persistence', 'sudoers modification'],

  // Obfuscation
  [/eval\s*\(\s*atob\s*\(/i,
    'eval_atob', 'critical', 'obfuscation', 'eval + base64 decode'],
  [/eval\s*\(\s*Buffer\s*\.\s*from/i,
    'eval_buffer', 'critical', 'obfuscation', 'eval + Buffer decode'],
]

const SCANNABLE_EXTENSIONS = new Set([
  '.md', '.txt', '.yaml', '.yml', '.json', '.toml',
  '.ts', '.js', '.py', '.sh', '.bash', '.zsh',
])

// ── Scanner ─────────────────────────────────────────────────────────────

function collectFiles(dir: string): string[] {
  const files: string[] = []
  const walk = (d: string) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = join(d, entry.name)
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules' && entry.name !== '.git') walk(full)
      } else if (SCANNABLE_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
        files.push(full)
      }
    }
  }
  try { walk(dir) } catch { /* directory may not exist */ }
  return files
}

export function scanSkill(skillPath: string, opts?: {
  source?: string
  trustLevel?: TrustLevel
  skillName?: string
}): ScanResult {
  const source = opts?.source ?? 'community'
  const trustLevel = opts?.trustLevel ?? (TRUSTED_REPOS.has(source) ? 'trusted' : 'community')
  const skillName = opts?.skillName ?? skillPath.split('/').pop() ?? 'unknown'

  const files = collectFiles(skillPath)
  const findings: Finding[] = []

  for (const file of files) {
    let content: string
    try { content = readFileSync(file, 'utf-8') } catch { continue }
    const lines = content.split('\n')

    for (let lineNo = 0; lineNo < lines.length; lineNo++) {
      const line = lines[lineNo]
      for (const [pattern, patternId, severity, category, description] of THREAT_PATTERNS) {
        const match = line.match(pattern)
        if (match) {
          findings.push({
            patternId,
            severity,
            category,
            file: relative(skillPath, file),
            line: lineNo + 1,
            match: match[0].slice(0, 120),
            description,
          })
        }
      }
    }
  }

  // Determine verdict from worst severity
  let verdict: Verdict = 'safe'
  if (findings.some(f => f.severity === 'critical')) verdict = 'dangerous'
  else if (findings.some(f => f.severity === 'high' || f.severity === 'medium')) verdict = 'caution'

  return {
    skillName,
    source,
    trustLevel,
    verdict,
    findings,
    scannedAt: new Date().toISOString(),
    summary: findings.length === 0
      ? `Skill '${skillName}' passed security scan.`
      : `Skill '${skillName}': ${findings.length} finding(s), verdict: ${verdict}`,
  }
}

export function shouldAllowInstall(result: ScanResult): { allowed: boolean; reason: string } {
  const policy = INSTALL_POLICY[result.trustLevel]
  if (!policy) return { allowed: false, reason: `Unknown trust level: ${result.trustLevel}` }

  const idx = VERDICT_INDEX[result.verdict]
  const action = policy[idx]

  if (action === 'allow') return { allowed: true, reason: `${result.trustLevel} source, verdict: ${result.verdict}` }
  if (action === 'block') return { allowed: false, reason: `Blocked: ${result.trustLevel} source with ${result.verdict} verdict` }
  return { allowed: false, reason: `Requires user approval: ${result.trustLevel} source with ${result.verdict} verdict` }
}

export function formatScanReport(result: ScanResult): string {
  const lines = [
    `Security Scan: ${result.skillName}`,
    `Source: ${result.source} (${result.trustLevel})`,
    `Verdict: ${result.verdict.toUpperCase()}`,
    `Findings: ${result.findings.length}`,
    '',
  ]
  for (const f of result.findings) {
    lines.push(`  [${f.severity.toUpperCase()}] ${f.patternId} — ${f.file}:${f.line}`)
    lines.push(`    ${f.description}`)
    lines.push(`    Match: ${f.match}`)
    lines.push('')
  }
  return lines.join('\n')
}
