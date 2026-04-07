import { describe, test, expect } from 'bun:test'
import { join } from 'node:path'
import { discoverSkills, SkillRegistry } from './index'

const SKILLS_DIR = join(import.meta.dir, '..')

describe('discoverSkills', () => {
  test('discovers skills from directory', () => {
    const skills = discoverSkills(SKILLS_DIR)
    expect(skills.length).toBeGreaterThanOrEqual(40)
  })

  test('each skill has id, name, and body', () => {
    const skills = discoverSkills(SKILLS_DIR)
    for (const skill of skills) {
      expect(skill.id).toBeTruthy()
      expect(skill.name).toBeTruthy()
      expect(skill.body).toBeTruthy()
      expect(skill.path).toContain('SKILL.md')
    }
  })

  test('finds known skills', () => {
    const skills = discoverSkills(SKILLS_DIR)
    const ids = skills.map((s) => s.id)
    expect(ids).toContain('notion')
    expect(ids).toContain('github')
    expect(ids).toContain('weather')
    expect(ids).toContain('summarize')
  })

  test('extracts description from frontmatter', () => {
    const skills = discoverSkills(SKILLS_DIR)
    const notion = skills.find((s) => s.id === 'notion')
    expect(notion).toBeDefined()
    expect(notion!.description).toBeTruthy()
  })

  test('returns empty for non-existent directory', () => {
    const skills = discoverSkills('/nonexistent/path')
    expect(skills).toHaveLength(0)
  })
})

describe('SkillRegistry', () => {
  test('loads skills from directory', () => {
    const registry = new SkillRegistry()
    const count = registry.loadFrom(SKILLS_DIR)
    expect(count).toBeGreaterThanOrEqual(40)
    expect(registry.size).toBe(count)
  })

  test('gets skill by id', () => {
    const registry = new SkillRegistry()
    registry.loadFrom(SKILLS_DIR)
    const skill = registry.get('github')
    expect(skill).toBeDefined()
    expect(skill!.name).toBeTruthy()
  })

  test('lists all skill ids', () => {
    const registry = new SkillRegistry()
    registry.loadFrom(SKILLS_DIR)
    const ids = registry.list()
    expect(ids.length).toBeGreaterThanOrEqual(40)
    expect(ids).toContain('weather')
  })

  test('search returns relevant results', () => {
    const registry = new SkillRegistry()
    registry.loadFrom(SKILLS_DIR)
    const results = registry.search('notion')
    expect(results.length).toBeGreaterThanOrEqual(1)
    expect(results[0].id).toBe('notion')
  })

  test('search is case-insensitive', () => {
    const registry = new SkillRegistry()
    registry.loadFrom(SKILLS_DIR)
    const a = registry.search('GitHub')
    const b = registry.search('github')
    expect(a.length).toBe(b.length)
  })

  test('checkRequirements returns missing env vars', () => {
    const registry = new SkillRegistry()
    registry.loadFrom(SKILLS_DIR)
    // For a non-existent skill
    const result = registry.checkRequirements('nonexistent')
    expect(result.available).toBe(false)
  })
})
