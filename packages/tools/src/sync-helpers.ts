import { execa } from 'execa'

// ─── Sync Helpers ─────────────────────────────────────────────────────────────
// Semi-auto sync tooling: fetch upstream tags, generate structured diff scaffolds,
// and create patch files for human/agent review.
// Uses execa directly (same dependency as bash.ts).

export interface DiffScaffold {
  fromTag: string
  toTag: string
  added: string[]
  modified: string[]
  deleted: string[]
  renamed: string[]
  diffStat: string
}

/**
 * Fetch all tags from an upstream remote, optionally filtering to those after `since`.
 */
export async function fetchUpstreamTags(repoUrl: string, since?: string): Promise<string[]> {
  const result = await execa('git', ['ls-remote', '--tags', '--sort=v:refname', repoUrl], {
    reject: false,
    timeout: 30_000,
  })
  if (result.exitCode !== 0) {
    throw new Error(`git ls-remote failed: ${result.stderr}`)
  }
  const tags = result.stdout
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const ref = line.split('\t')[1] ?? ''
      return ref.replace('refs/tags/', '').replace('^{}', '')
    })
    .filter((t) => t && !t.endsWith('^{}'))
    // Deduplicate (annotated tags appear twice)
    .filter((t, i, arr) => arr.indexOf(t) === i)

  if (!since) return tags
  const idx = tags.indexOf(since)
  return idx === -1 ? tags : tags.slice(idx + 1)
}

/**
 * Generate a structured diff scaffold between two git tags in a local repo.
 */
export async function generateDiffScaffold(
  repoDir: string,
  fromTag: string,
  toTag: string,
): Promise<DiffScaffold> {
  const [nameStatus, diffStat] = await Promise.all([
    execa('git', ['diff', '--name-status', fromTag, toTag], { cwd: repoDir, reject: false, timeout: 60_000 }),
    execa('git', ['diff', '--stat', fromTag, toTag], { cwd: repoDir, reject: false, timeout: 60_000 }),
  ])

  if (nameStatus.exitCode !== 0) {
    throw new Error(`git diff --name-status failed: ${nameStatus.stderr}`)
  }

  const added: string[] = []
  const modified: string[] = []
  const deleted: string[] = []
  const renamed: string[] = []

  for (const line of nameStatus.stdout.split('\n').filter(Boolean)) {
    const status = line[0]
    const file = line.slice(1).trim().split('\t').pop() ?? ''
    switch (status) {
      case 'A': added.push(file); break
      case 'M': modified.push(file); break
      case 'D': deleted.push(file); break
      case 'R': renamed.push(file); break
    }
  }

  return {
    fromTag,
    toTag,
    added,
    modified,
    deleted,
    renamed,
    diffStat: diffStat.stdout,
  }
}

/**
 * Generate .patch files between two tags for human/agent review.
 */
export async function scaffoldPatchFiles(
  repoDir: string,
  fromTag: string,
  toTag: string,
  outDir: string,
): Promise<string[]> {
  // Ensure output directory exists
  await execa('mkdir', ['-p', outDir])

  const result = await execa(
    'git',
    ['format-patch', `${fromTag}..${toTag}`, '-o', outDir],
    { cwd: repoDir, reject: false, timeout: 120_000 },
  )

  if (result.exitCode !== 0) {
    throw new Error(`git format-patch failed: ${result.stderr}`)
  }

  return result.stdout.split('\n').filter(Boolean)
}
