/**
 * Dashboard API router
 * Ported from srcodes/picoclaw/web/backend/api/router.go
 *
 * Binds all dashboard API handlers into a single Bun.serve fetch handler.
 */

import { join } from 'node:path'
import { ConfigHandler } from './config-handler.js'
import { ModelsHandler } from './models-handler.js'
import { ChannelsHandler } from './channels-handler.js'
import { GatewayHandler } from './gateway-handler.js'
import { SessionsHandler } from './sessions-handler.js'
import { OAuthHandler } from './oauth-handler.js'
import { SkillsHandler } from './skills-handler.js'
import { ToolsHandler } from './tools-handler.js'
import { SystemHandler } from './system-handler.js'
import {
  isDashboardAuthed,
  buildSessionCookie,
  buildClearCookie,
  sessionCookieValue,
  type DashboardAuthConfig,
} from './auth-middleware.js'

export interface DashboardServerOptions {
  port?: number
  dataDir: string
  configPath: string
  skillsDir: string
  gatewayCommand?: string[]
  dashboardToken?: string
}

export function createDashboardServer(opts: DashboardServerOptions) {
  const {
    port = 18790,
    dataDir,
    configPath,
    skillsDir,
    gatewayCommand = ['bun', 'run', 'gateway'],
    dashboardToken = '',
  } = opts

  const config = new ConfigHandler(configPath)
  const models = new ModelsHandler(configPath)
  const channels = new ChannelsHandler(configPath)
  const gateway = new GatewayHandler(gatewayCommand)
  const sessions = new SessionsHandler(dataDir)
  const oauth = new OAuthHandler(dataDir)
  const skills = new SkillsHandler(skillsDir)
  const tools = new ToolsHandler(configPath)
  const system = new SystemHandler(dataDir)

  let authConfig: DashboardAuthConfig | null = null
  if (dashboardToken) {
    const signingKey = new TextEncoder().encode(dashboardToken)
    // Compute expected cookie asynchronously, fall back to token-only auth
    sessionCookieValue(signingKey, dashboardToken).then((cookie) => {
      authConfig = { expectedCookie: cookie, token: dashboardToken }
    })
    authConfig = { expectedCookie: '', token: dashboardToken }
  }

  return Bun.serve({
    port,
    async fetch(request) {
      const url = new URL(request.url)
      const path = url.pathname
      const method = request.method

      // Auth check for API routes (skip login endpoint)
      if (path.startsWith('/api/') && authConfig) {
        if (
          path !== '/api/auth/login' &&
          !isDashboardAuthed(request, authConfig)
        ) {
          return Response.json(
            { error: 'Unauthorized' },
            { status: 401 },
          )
        }
      }

      // Auth login/logout
      if (path === '/api/auth/login' && method === 'POST') {
        return handleAuthLogin(request, authConfig)
      }
      if (path === '/api/auth/logout' && method === 'POST') {
        return handleAuthLogout(request)
      }

      // Config
      if (path === '/api/config') {
        if (method === 'GET') return config.handleGet()
        if (method === 'PUT') return config.handlePut(request)
        if (method === 'PATCH') return config.handlePatch(request)
      }

      // Models
      if (path === '/api/models' && method === 'GET') return models.handleList()
      if (path === '/api/models' && method === 'POST') return models.handleAdd(request)
      if (path === '/api/models/default' && method === 'POST') {
        return models.handleSetDefault(request)
      }
      const modelMatch = path.match(/^\/api\/models\/(\d+)$/)
      if (modelMatch) {
        const idx = parseInt(modelMatch[1], 10)
        if (method === 'PUT') return models.handleUpdate(request, idx)
        if (method === 'DELETE') return models.handleDelete(idx)
      }

      // Channels
      if (path === '/api/channels/catalog' && method === 'GET') {
        return channels.handleCatalog()
      }
      const channelConfigMatch = path.match(
        /^\/api\/channels\/([a-z_-]+)\/config$/,
      )
      if (channelConfigMatch) {
        const name = channelConfigMatch[1]
        if (method === 'GET') return channels.handleGetConfig(name)
        if (method === 'PUT') return channels.handleUpdateConfig(name, request)
      }

      // Gateway
      if (path === '/api/gateway/status' && method === 'GET') {
        return gateway.handleStatus()
      }
      if (path === '/api/gateway/start' && method === 'POST') {
        return gateway.handleStart()
      }
      if (path === '/api/gateway/stop' && method === 'POST') {
        return gateway.handleStop()
      }
      if (path === '/api/gateway/restart' && method === 'POST') {
        return gateway.handleRestart()
      }
      if (path === '/api/gateway/logs' && method === 'GET') {
        return gateway.handleLogs(request)
      }
      if (path === '/api/gateway/logs/clear' && method === 'POST') {
        return gateway.handleClearLogs()
      }

      // Sessions
      if (path === '/api/sessions' && method === 'GET') {
        return sessions.handleList(request)
      }
      const sessionMatch = path.match(/^\/api\/sessions\/([^/]+)$/)
      if (sessionMatch) {
        const id = sessionMatch[1]
        if (method === 'GET') return sessions.handleGet(id)
        if (method === 'DELETE') return sessions.handleDelete(id)
      }

      // OAuth
      if (path === '/api/oauth/providers' && method === 'GET') {
        return oauth.handleProviders()
      }
      if (path === '/api/oauth/login' && method === 'POST') {
        return oauth.handleLogin(request)
      }
      if (path === '/api/oauth/logout' && method === 'POST') {
        return oauth.handleLogout(request)
      }
      const flowMatch = path.match(/^\/api\/oauth\/flows\/([^/]+)$/)
      if (flowMatch && method === 'GET') return oauth.handleGetFlow(flowMatch[1])
      const flowPollMatch = path.match(/^\/api\/oauth\/flows\/([^/]+)\/poll$/)
      if (flowPollMatch && method === 'POST') {
        return oauth.handlePollFlow(flowPollMatch[1])
      }

      // Skills
      if (path === '/api/skills' && method === 'GET') return skills.handleList()
      if (path === '/api/skills/search' && method === 'GET') {
        return skills.handleSearch(request)
      }
      if (path === '/api/skills/install' && method === 'POST') {
        return skills.handleInstall(request)
      }
      const skillMatch = path.match(/^\/api\/skills\/([^/]+)$/)
      if (skillMatch && method === 'GET') return skills.handleGet(skillMatch[1])
      const skillUninstallMatch = path.match(
        /^\/api\/skills\/([^/]+)\/uninstall$/,
      )
      if (skillUninstallMatch && method === 'POST') {
        return skills.handleUninstall(skillUninstallMatch[1])
      }

      // Tools
      if (path === '/api/tools' && method === 'GET') return tools.handleList()
      const toolStateMatch = path.match(/^\/api\/tools\/([^/]+)\/state$/)
      if (toolStateMatch && method === 'PUT') {
        return tools.handleSetState(toolStateMatch[1], request)
      }

      // System
      if (path === '/api/system/version' && method === 'GET') {
        return system.handleVersion()
      }
      if (path === '/api/system/autostart') {
        if (method === 'GET') return system.handleAutoStart()
        if (method === 'PUT') return system.handleSetAutoStart(request)
      }
      if (path === '/api/system/launcher-config') {
        if (method === 'GET') return system.handleGetLauncherConfig()
        if (method === 'PUT') return system.handleSetLauncherConfig(request)
      }

      return new Response('Not Found', { status: 404 })
    },
  })
}

async function handleAuthLogin(
  request: Request,
  authConfig: DashboardAuthConfig | null,
): Promise<Response> {
  if (!authConfig) {
    return Response.json({ status: 'ok', message: 'No auth required' })
  }
  const { token } = (await request.json()) as { token?: string }
  if (!token || token !== authConfig.token) {
    return Response.json({ error: 'Invalid token' }, { status: 401 })
  }
  const isSecure =
    request.url.startsWith('https') ||
    request.headers.get('x-forwarded-proto') === 'https'
  const cookie = buildSessionCookie(authConfig.expectedCookie, isSecure)
  return new Response(JSON.stringify({ status: 'ok' }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': cookie,
    },
  })
}

function handleAuthLogout(request: Request): Response {
  const isSecure =
    request.url.startsWith('https') ||
    request.headers.get('x-forwarded-proto') === 'https'
  const cookie = buildClearCookie(isSecure)
  return new Response(JSON.stringify({ status: 'ok' }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': cookie,
    },
  })
}
