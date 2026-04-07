/**
 * Dashboard skills API handler
 * Ported from srcodes/picoclaw/web/backend/api/skills.go
 *
 * GET  /api/skills              — List installed skills
 * GET  /api/skills/:name        — Get skill detail
 * GET  /api/skills/search       — Search skill registries
 * POST /api/skills/install      — Install a skill
 * POST /api/skills/:name/uninstall — Uninstall a skill
 */

import { readdir, readFile, rm, stat, mkdir, writeFile } from 'node:fs/promises'
import { join, basename } from 'node:path'
import type { SkillItem } from './types.js'

export class SkillsHandler {
  constructor(private readonly skillsDir: string) {}

  async handleList(): Promise<Response> {
    const skills = await this.discoverSkills()
    return Response.json({ skills })
  }

  async handleGet(name: string): Promise<Response> {
    const safeName = name.replace(/[^a-zA-Z0-9_-]/g, '')
    const skillPath = join(this.skillsDir, safeName, 'SKILL.md')
    try {
      const content = await readFile(skillPath, 'utf-8')
      const meta = this.parseSkillFrontmatter(content, safeName, skillPath)
      return Response.json({ ...meta, content })
    } catch {
      return Response.json({ error: 'Skill not found' }, { status: 404 })
    }
  }

  async handleSearch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const query = (url.searchParams.get('q') ?? '').toLowerCase()
    const limit = parseInt(url.searchParams.get('limit') ?? '20', 10)
    const offset = parseInt(url.searchParams.get('offset') ?? '0', 10)

    const all = await this.discoverSkills()
    const filtered = query
      ? all.filter(
          (s) =>
            s.name.toLowerCase().includes(query) ||
            s.description.toLowerCase().includes(query),
        )
      : all
    const page = filtered.slice(offset, offset + limit)
    return Response.json({
      results: page.map((s) => ({
        slug: s.name,
        display_name: s.name,
        summary: s.description,
        installed: true,
      })),
      limit,
      offset,
      has_more: offset + limit < filtered.length,
    })
  }

  async handleInstall(request: Request): Promise<Response> {
    const body = (await request.json()) as {
      slug: string
      content?: string
    }
    const safeName = body.slug.replace(/[^a-zA-Z0-9_-]/g, '')
    const dir = join(this.skillsDir, safeName)
    await mkdir(dir, { recursive: true })
    await writeFile(
      join(dir, 'SKILL.md'),
      body.content ?? `# ${safeName}\n\nInstalled skill placeholder.`,
      'utf-8',
    )
    return Response.json({ status: 'ok', slug: safeName })
  }

  async handleUninstall(name: string): Promise<Response> {
    const safeName = name.replace(/[^a-zA-Z0-9_-]/g, '')
    try {
      await rm(join(this.skillsDir, safeName), { recursive: true })
      return Response.json({ status: 'ok' })
    } catch {
      return Response.json({ error: 'Skill not found' }, { status: 404 })
    }
  }

  private async discoverSkills(): Promise<SkillItem[]> {
    let entries: string[]
    try {
      entries = await readdir(this.skillsDir)
    } catch {
      return []
    }
    const skills: SkillItem[] = []
    for (const entry of entries) {
      const skillPath = join(this.skillsDir, entry, 'SKILL.md')
      try {
        const content = await readFile(skillPath, 'utf-8')
        skills.push(this.parseSkillFrontmatter(content, entry, skillPath))
      } catch { /* not a skill */ }
    }
    return skills
  }

  private parseSkillFrontmatter(
    content: string,
    name: string,
    path: string,
  ): SkillItem {
    let description = ''
    const match = content.match(/^---\n([\s\S]*?)\n---/)
    if (match) {
      const descLine = match[1]
        .split('\n')
        .find((l) => l.startsWith('description:'))
      if (descLine) description = descLine.replace('description:', '').trim()
    }
    if (!description) {
      const heading = content.match(/^#\s+(.+)/m)
      description = heading?.[1] ?? name
    }
    return {
      name,
      path,
      source: 'workspace',
      description,
      origin_kind: 'manual',
    }
  }
}
