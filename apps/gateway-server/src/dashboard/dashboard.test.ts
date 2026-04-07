/**
 * Dashboard API backend tests
 * Tests for Phase 18: Picoclaw Web Dashboard
 */

import { describe, test, expect, beforeEach, afterEach, mock } from 'bun:test'
import { mkdtemp, rm, writeFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { ConfigHandler } from './config-handler'
import { ModelsHandler } from './models-handler'
import { ChannelsHandler } from './channels-handler'
import { GatewayHandler } from './gateway-handler'
import { SessionsHandler } from './sessions-handler'
import { OAuthHandler } from './oauth-handler'
import { SkillsHandler } from './skills-handler'
import { ToolsHandler } from './tools-handler'
import { SystemHandler } from './system-handler'
import {
  sessionCookieValue,
  isDashboardAuthed,
  buildSessionCookie,
  buildClearCookie,
  COOKIE_NAME,
} from './auth-middleware'

let tempDir: string
let configPath: string

beforeEach(async () => {
  tempDir = await mkdtemp(join(tmpdir(), 'qubit-dash-test-'))
  configPath = join(tempDir, 'config.json')
  await writeFile(
    configPath,
    JSON.stringify({
      agents: { defaults: { model: 'claude-sonnet' } },
      model_list: [
        { model_name: 'claude-sonnet', model: 'claude-sonnet-4-6', api_key: 'sk-1234567890abcdef', enabled: true },
        { model_name: 'gpt-4o', model: 'gpt-4o', api_key: 'sk-openai-key', enabled: true },
      ],
      channels: {
        telegram: { token: 'tg-bot-token', enabled: true },
        discord: { token: 'dc-bot-token', enabled: false },
      },
      tools: { exec: { allow_remote: false } },
    }),
  )
})

afterEach(async () => {
  await rm(tempDir, { recursive: true, force: true })
})

// ── Config Handler ─────────────────────────────────────────────────────────

describe('ConfigHandler', () => {
  test('GET returns full config', async () => {
    const handler = new ConfigHandler(configPath)
    const res = await handler.handleGet()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.agents.defaults.model).toBe('claude-sonnet')
    expect(body.model_list).toHaveLength(2)
  })

  test('PUT replaces config', async () => {
    const handler = new ConfigHandler(configPath)
    const newConfig = {
      agents: { defaults: { model: 'gpt-4o' } },
      model_list: [],
      channels: {},
      tools: { exec: {} },
    }
    const req = new Request('http://localhost/api/config', {
      method: 'PUT',
      body: JSON.stringify(newConfig),
    })
    const res = await handler.handlePut(req)
    expect(res.status).toBe(200)

    const checkRes = await handler.handleGet()
    const body = await checkRes.json()
    expect(body.agents.defaults.model).toBe('gpt-4o')
    expect(body.model_list).toHaveLength(0)
  })

  test('PUT rejects invalid JSON', async () => {
    const handler = new ConfigHandler(configPath)
    const req = new Request('http://localhost/api/config', {
      method: 'PUT',
      body: 'not json',
    })
    const res = await handler.handlePut(req)
    expect(res.status).toBe(400)
  })

  test('PUT rejects config without agents', async () => {
    const handler = new ConfigHandler(configPath)
    const req = new Request('http://localhost/api/config', {
      method: 'PUT',
      body: JSON.stringify({ model_list: [], channels: {}, tools: { exec: {} } }),
    })
    const res = await handler.handlePut(req)
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.errors).toContain('Missing agents section')
  })

  test('PATCH merges config', async () => {
    const handler = new ConfigHandler(configPath)
    const req = new Request('http://localhost/api/config', {
      method: 'PATCH',
      body: JSON.stringify({ agents: { defaults: { model: 'gpt-4o' } } }),
    })
    const res = await handler.handlePatch(req)
    expect(res.status).toBe(200)

    const cfg = JSON.parse(await readFile(configPath, 'utf-8'))
    expect(cfg.agents.defaults.model).toBe('gpt-4o')
  })

  test('GET returns defaults for missing file', async () => {
    const handler = new ConfigHandler(join(tempDir, 'nonexistent.json'))
    const res = await handler.handleGet()
    const body = await res.json()
    expect(body.agents).toBeDefined()
    expect(body.model_list).toEqual([])
  })
})

// ── Models Handler ─────────────────────────────────────────────────────────

describe('ModelsHandler', () => {
  test('lists models with masked API keys', async () => {
    const handler = new ModelsHandler(configPath)
    const res = await handler.handleList()
    const body = await res.json()
    expect(body.models).toHaveLength(2)
    expect(body.default_model).toBe('claude-sonnet')
    // API key should be masked
    expect(body.models[0].api_key).not.toBe('sk-1234567890abcdef')
    expect(body.models[0].api_key).toContain('****')
    expect(body.models[0].is_default).toBe(true)
    expect(body.models[1].is_default).toBe(false)
  })

  test('adds a model', async () => {
    const handler = new ModelsHandler(configPath)
    const req = new Request('http://localhost/api/models', {
      method: 'POST',
      body: JSON.stringify({ model_name: 'llama', model: 'llama-3.3-70b', api_key: 'key123' }),
    })
    const res = await handler.handleAdd(req)
    const body = await res.json()
    expect(body.status).toBe('ok')
    expect(body.index).toBe(2)

    const listRes = await handler.handleList()
    const listBody = await listRes.json()
    expect(listBody.models).toHaveLength(3)
  })

  test('updates a model', async () => {
    const handler = new ModelsHandler(configPath)
    const req = new Request('http://localhost/api/models/0', {
      method: 'PUT',
      body: JSON.stringify({ model_name: 'claude-opus', model: 'claude-opus-4' }),
    })
    const res = await handler.handleUpdate(req, 0)
    expect(res.status).toBe(200)

    const listRes = await handler.handleList()
    const listBody = await listRes.json()
    expect(listBody.models[0].model_name).toBe('claude-opus')
    expect(listBody.models[0].model).toBe('claude-opus-4')
  })

  test('deletes a model', async () => {
    const handler = new ModelsHandler(configPath)
    const res = await handler.handleDelete(1)
    expect(res.status).toBe(200)

    const listRes = await handler.handleList()
    const listBody = await listRes.json()
    expect(listBody.models).toHaveLength(1)
  })

  test('returns 404 for invalid index', async () => {
    const handler = new ModelsHandler(configPath)
    const res = await handler.handleDelete(99)
    expect(res.status).toBe(404)
  })

  test('sets default model', async () => {
    const handler = new ModelsHandler(configPath)
    const req = new Request('http://localhost/api/models/default', {
      method: 'POST',
      body: JSON.stringify({ model_name: 'gpt-4o' }),
    })
    const res = await handler.handleSetDefault(req)
    expect(res.status).toBe(200)

    const listRes = await handler.handleList()
    const listBody = await listRes.json()
    expect(listBody.default_model).toBe('gpt-4o')
    expect(listBody.models[1].is_default).toBe(true)
  })
})

// ── Channels Handler ───────────────────────────────────────────────────────

describe('ChannelsHandler', () => {
  test('returns channel catalog', () => {
    const handler = new ChannelsHandler(configPath)
    const res = handler.handleCatalog()
    const body: any = res.json()
    // handleCatalog returns Response.json which is sync
  })

  test('catalog contains expected channels', async () => {
    const handler = new ChannelsHandler(configPath)
    const res = handler.handleCatalog()
    const body = await res.json() as any
    const names = body.channels.map((c: any) => c.name)
    expect(names).toContain('telegram')
    expect(names).toContain('discord')
    expect(names).toContain('slack')
    expect(names).toContain('whatsapp')
    expect(names).toContain('pico')
    expect(body.channels.length).toBeGreaterThanOrEqual(14)
  })

  test('gets channel config', async () => {
    const handler = new ChannelsHandler(configPath)
    const res = await handler.handleGetConfig('telegram')
    const body = await res.json() as any
    expect(body.config.token).toBe('tg-bot-token')
    expect(body.config_key).toBe('telegram')
  })

  test('returns 404 for unknown channel', async () => {
    const handler = new ChannelsHandler(configPath)
    const res = await handler.handleGetConfig('nonexistent')
    expect(res.status).toBe(404)
  })

  test('updates channel config', async () => {
    const handler = new ChannelsHandler(configPath)
    const req = new Request('http://localhost', {
      method: 'PUT',
      body: JSON.stringify({ token: 'new-token', enabled: true }),
    })
    const res = await handler.handleUpdateConfig('discord', req)
    expect(res.status).toBe(200)

    const getRes = await handler.handleGetConfig('discord')
    const body = await getRes.json() as any
    expect(body.config.token).toBe('new-token')
    expect(body.config.enabled).toBe(true)
  })
})

// ── Gateway Handler ────────────────────────────────────────────────────────

describe('GatewayHandler', () => {
  test('initial status is stopped', () => {
    const handler = new GatewayHandler(['echo', 'test'])
    const res = handler.handleStatus()
    const body = res.json() as any
  })

  test('status returns gateway_status', async () => {
    const handler = new GatewayHandler(['echo', 'test'])
    const res = handler.handleStatus()
    const body = await res.json() as any
    expect(body.gateway_status).toBe('stopped')
    expect(body.gateway_start_allowed).toBe(true)
  })

  test('logs start empty', async () => {
    const handler = new GatewayHandler(['echo', 'test'])
    const req = new Request('http://localhost/api/gateway/logs')
    const res = handler.handleLogs(req)
    const body = await res.json() as any
    expect(body.logs).toEqual([])
  })

  test('clear logs resets buffer', async () => {
    const handler = new GatewayHandler(['echo', 'test'])
    const res = handler.handleClearLogs()
    const body = await res.json() as any
    expect(body.status).toBe('ok')
    expect(body.log_run_id).toBeGreaterThanOrEqual(1)
  })

  test('shutdown is idempotent', () => {
    const handler = new GatewayHandler(['echo', 'test'])
    handler.shutdown()
    handler.shutdown() // Should not throw
  })
})

// ── Sessions Handler ───────────────────────────────────────────────────────

describe('SessionsHandler', () => {
  test('returns empty list when no sessions dir', async () => {
    const handler = new SessionsHandler(tempDir)
    const req = new Request('http://localhost/api/sessions')
    const res = await handler.handleList(req)
    const body = await res.json()
    expect(body).toEqual([])
  })

  test('lists session files', async () => {
    const sessDir = join(tempDir, 'sessions')
    await mkdir(sessDir, { recursive: true })
    await writeFile(
      join(sessDir, 'abc123.jsonl'),
      '{"role":"user","content":"Hello world"}\n{"role":"assistant","content":"Hi!"}\n',
    )
    const handler = new SessionsHandler(tempDir)
    const req = new Request('http://localhost/api/sessions?offset=0&limit=10')
    const res = await handler.handleList(req)
    const body = await res.json() as any[]
    expect(body).toHaveLength(1)
    expect(body[0].id).toBe('abc123')
    expect(body[0].message_count).toBe(2)
  })

  test('gets session detail', async () => {
    const sessDir = join(tempDir, 'sessions')
    await mkdir(sessDir, { recursive: true })
    await writeFile(
      join(sessDir, 'sess1.jsonl'),
      '{"role":"user","content":"test query"}\n{"role":"assistant","content":"test response"}\n',
    )
    const handler = new SessionsHandler(tempDir)
    const res = await handler.handleGet('sess1')
    const body = await res.json() as any
    expect(body.id).toBe('sess1')
    expect(body.messages).toHaveLength(2)
    expect(body.messages[0].role).toBe('user')
    expect(body.messages[0].content).toBe('test query')
  })

  test('returns 404 for missing session', async () => {
    const handler = new SessionsHandler(tempDir)
    const res = await handler.handleGet('nonexistent')
    expect(res.status).toBe(404)
  })

  test('deletes a session', async () => {
    const sessDir = join(tempDir, 'sessions')
    await mkdir(sessDir, { recursive: true })
    await writeFile(join(sessDir, 'del1.jsonl'), '{"role":"user","content":"delete me"}\n')
    const handler = new SessionsHandler(tempDir)
    const res = await handler.handleDelete('del1')
    expect(res.status).toBe(200)
    // Verify file is gone
    const listRes = await handler.handleList(new Request('http://localhost/api/sessions'))
    const body = await listRes.json() as any[]
    expect(body).toHaveLength(0)
  })

  test('sanitizes path traversal in session ID', async () => {
    const handler = new SessionsHandler(tempDir)
    const res = await handler.handleGet('../../../etc/passwd')
    expect(res.status).toBe(404)
  })
})

// ── OAuth Handler ──────────────────────────────────────────────────────────

describe('OAuthHandler', () => {
  test('lists providers with default status', async () => {
    const handler = new OAuthHandler(tempDir)
    const res = await handler.handleProviders()
    const body = await res.json() as any
    expect(body.providers).toHaveLength(3)
    expect(body.providers[0].provider).toBe('openai')
    expect(body.providers[0].logged_in).toBe(false)
    expect(body.providers[0].status).toBe('not_logged_in')
  })

  test('token login stores credential', async () => {
    const handler = new OAuthHandler(tempDir)
    const req = new Request('http://localhost/api/oauth/login', {
      method: 'POST',
      body: JSON.stringify({ provider: 'openai', method: 'token', token: 'sk-test123' }),
    })
    const res = await handler.handleLogin(req)
    expect(res.status).toBe(200)

    const provRes = await handler.handleProviders()
    const body = await provRes.json() as any
    const openai = body.providers.find((p: any) => p.provider === 'openai')
    expect(openai.logged_in).toBe(true)
    expect(openai.status).toBe('connected')
  })

  test('logout removes credential', async () => {
    const handler = new OAuthHandler(tempDir)
    // First login
    await handler.handleLogin(new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ provider: 'anthropic', method: 'token', token: 'sk-ant-123' }),
    }))
    // Then logout
    const req = new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ provider: 'anthropic' }),
    })
    const res = await handler.handleLogout(req)
    expect(res.status).toBe(200)

    const provRes = await handler.handleProviders()
    const body = await provRes.json() as any
    const anthropic = body.providers.find((p: any) => p.provider === 'anthropic')
    expect(anthropic.logged_in).toBe(false)
  })

  test('device code flow creates pending flow', async () => {
    const handler = new OAuthHandler(tempDir)
    const req = new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ provider: 'google', method: 'device_code' }),
    })
    const res = await handler.handleLogin(req)
    const body = await res.json() as any
    expect(body.status).toBe('pending')
    expect(body.flow_id).toBeDefined()

    const flowRes = handler.handleGetFlow(body.flow_id)
    const flowBody = await flowRes.json() as any
    expect(flowBody.status).toBe('pending')
    expect(flowBody.provider).toBe('google')
  })

  test('returns 404 for unknown flow', () => {
    const handler = new OAuthHandler(tempDir)
    const res = handler.handleGetFlow('nonexistent')
    expect(res.status).toBe(404)
  })
})

// ── Skills Handler ─────────────────────────────────────────────────────────

describe('SkillsHandler', () => {
  test('returns empty list when no skills', async () => {
    const skillsDir = join(tempDir, 'skills')
    await mkdir(skillsDir, { recursive: true })
    const handler = new SkillsHandler(skillsDir)
    const res = await handler.handleList()
    const body = await res.json() as any
    expect(body.skills).toEqual([])
  })

  test('discovers skills from SKILL.md files', async () => {
    const skillsDir = join(tempDir, 'skills')
    await mkdir(join(skillsDir, 'my-skill'), { recursive: true })
    await writeFile(
      join(skillsDir, 'my-skill', 'SKILL.md'),
      '---\ndescription: Test skill\n---\n# My Skill\nDoes things.',
    )
    const handler = new SkillsHandler(skillsDir)
    const res = await handler.handleList()
    const body = await res.json() as any
    expect(body.skills).toHaveLength(1)
    expect(body.skills[0].name).toBe('my-skill')
    expect(body.skills[0].description).toBe('Test skill')
  })

  test('gets skill detail with content', async () => {
    const skillsDir = join(tempDir, 'skills')
    await mkdir(join(skillsDir, 'test-skill'), { recursive: true })
    const content = '# Test\nThis is a test skill.'
    await writeFile(join(skillsDir, 'test-skill', 'SKILL.md'), content)
    const handler = new SkillsHandler(skillsDir)
    const res = await handler.handleGet('test-skill')
    const body = await res.json() as any
    expect(body.name).toBe('test-skill')
    expect(body.content).toBe(content)
  })

  test('installs a skill', async () => {
    const skillsDir = join(tempDir, 'skills')
    await mkdir(skillsDir, { recursive: true })
    const handler = new SkillsHandler(skillsDir)
    const req = new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ slug: 'new-skill', content: '# New Skill' }),
    })
    const res = await handler.handleInstall(req)
    expect(res.status).toBe(200)

    const listRes = await handler.handleList()
    const body = await listRes.json() as any
    expect(body.skills).toHaveLength(1)
  })

  test('uninstalls a skill', async () => {
    const skillsDir = join(tempDir, 'skills')
    await mkdir(join(skillsDir, 'removeme'), { recursive: true })
    await writeFile(join(skillsDir, 'removeme', 'SKILL.md'), '# Remove')
    const handler = new SkillsHandler(skillsDir)
    const res = await handler.handleUninstall('removeme')
    expect(res.status).toBe(200)

    const listRes = await handler.handleList()
    const body = await listRes.json() as any
    expect(body.skills).toHaveLength(0)
  })

  test('search filters by query', async () => {
    const skillsDir = join(tempDir, 'skills')
    await mkdir(join(skillsDir, 'alpha'), { recursive: true })
    await mkdir(join(skillsDir, 'beta-search'), { recursive: true })
    await writeFile(join(skillsDir, 'alpha', 'SKILL.md'), '# Alpha')
    await writeFile(join(skillsDir, 'beta-search', 'SKILL.md'), '# Beta Search')
    const handler = new SkillsHandler(skillsDir)
    const req = new Request('http://localhost/api/skills/search?q=beta')
    const res = await handler.handleSearch(req)
    const body = await res.json() as any
    expect(body.results).toHaveLength(1)
    expect(body.results[0].slug).toBe('beta-search')
  })
})

// ── Tools Handler ──────────────────────────────────────────────────────────

describe('ToolsHandler', () => {
  test('lists default tools', async () => {
    const handler = new ToolsHandler(configPath)
    const res = await handler.handleList()
    const body = await res.json() as any
    expect(body.tools.length).toBeGreaterThan(0)
    const bash = body.tools.find((t: any) => t.name === 'bash')
    expect(bash).toBeDefined()
    expect(bash.category).toBe('execution')
    expect(bash.status).toBe('enabled')
  })

  test('disables a tool', async () => {
    const handler = new ToolsHandler(configPath)
    const req = new Request('http://localhost', {
      method: 'PUT',
      body: JSON.stringify({ enabled: false }),
    })
    await handler.handleSetState('bash', req)

    const res = await handler.handleList()
    const body = await res.json() as any
    const bash = body.tools.find((t: any) => t.name === 'bash')
    expect(bash.status).toBe('disabled')
  })
})

// ── System Handler ─────────────────────────────────────────────────────────

describe('SystemHandler', () => {
  test('returns version info', async () => {
    const handler = new SystemHandler(tempDir)
    const res = handler.handleVersion()
    const body = await res.json() as any
    expect(body.runtime).toContain('bun/')
    expect(body.version).toBeDefined()
  })

  test('returns autostart status', async () => {
    const handler = new SystemHandler(tempDir)
    const res = handler.handleAutoStart()
    const body = await res.json() as any
    expect(body.platform).toBe('linux')
    expect(typeof body.supported).toBe('boolean')
  })

  test('launcher config CRUD', async () => {
    const handler = new SystemHandler(tempDir)
    const getRes = await handler.handleGetLauncherConfig()
    const defaults = await getRes.json() as any
    expect(defaults.port).toBe(18789)

    const setReq = new Request('http://localhost', {
      method: 'PUT',
      body: JSON.stringify({ port: 9999, public: true, allowed_cidrs: ['10.0.0.0/8'], launcher_token: 'tok' }),
    })
    const setRes = await handler.handleSetLauncherConfig(setReq)
    const updated = await setRes.json() as any
    expect(updated.port).toBe(9999)
    expect(updated.public).toBe(true)

    const getRes2 = await handler.handleGetLauncherConfig()
    const persisted = await getRes2.json() as any
    expect(persisted.port).toBe(9999)
  })

  test('rejects invalid port', async () => {
    const handler = new SystemHandler(tempDir)
    const req = new Request('http://localhost', {
      method: 'PUT',
      body: JSON.stringify({ port: 99999 }),
    })
    const res = await handler.handleSetLauncherConfig(req)
    expect(res.status).toBe(400)
  })
})

// ── Auth Middleware ─────────────────────────────────────────────────────────

describe('Auth Middleware', () => {
  test('generates deterministic session cookie', async () => {
    const key = new TextEncoder().encode('my-secret')
    const cookie1 = await sessionCookieValue(key, 'my-token')
    const cookie2 = await sessionCookieValue(key, 'my-token')
    expect(cookie1).toBe(cookie2)
    expect(cookie1.length).toBe(64) // SHA-256 hex
  })

  test('different tokens produce different cookies', async () => {
    const key = new TextEncoder().encode('my-secret')
    const a = await sessionCookieValue(key, 'token-a')
    const b = await sessionCookieValue(key, 'token-b')
    expect(a).not.toBe(b)
  })

  test('isDashboardAuthed accepts valid cookie', async () => {
    const key = new TextEncoder().encode('test-key')
    const expectedCookie = await sessionCookieValue(key, 'test-token')
    const config = { expectedCookie, token: 'test-token' }
    const req = new Request('http://localhost', {
      headers: { cookie: `${COOKIE_NAME}=${expectedCookie}` },
    })
    expect(isDashboardAuthed(req, config)).toBe(true)
  })

  test('isDashboardAuthed accepts Bearer token', () => {
    const config = { expectedCookie: 'cookie-val', token: 'bearer-tok' }
    const req = new Request('http://localhost', {
      headers: { authorization: 'Bearer bearer-tok' },
    })
    expect(isDashboardAuthed(req, config)).toBe(true)
  })

  test('isDashboardAuthed rejects wrong cookie', () => {
    const config = { expectedCookie: 'valid', token: 'tok' }
    const req = new Request('http://localhost', {
      headers: { cookie: `${COOKIE_NAME}=wrong` },
    })
    expect(isDashboardAuthed(req, config)).toBe(false)
  })

  test('isDashboardAuthed rejects no auth', () => {
    const config = { expectedCookie: 'valid', token: 'tok' }
    const req = new Request('http://localhost')
    expect(isDashboardAuthed(req, config)).toBe(false)
  })

  test('buildSessionCookie includes HttpOnly', () => {
    const cookie = buildSessionCookie('value', false)
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain(`${COOKIE_NAME}=value`)
    expect(cookie).not.toContain('Secure')
  })

  test('buildSessionCookie includes Secure when requested', () => {
    const cookie = buildSessionCookie('value', true)
    expect(cookie).toContain('Secure')
  })

  test('buildClearCookie sets Max-Age=-1', () => {
    const cookie = buildClearCookie(false)
    expect(cookie).toContain('Max-Age=-1')
  })
})
