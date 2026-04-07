/**
 * Route tree definition
 * Ported from srcodes/picoclaw/web/frontend/src/routeTree.gen.ts
 * (Manual tree — no codegen plugin needed)
 */

import { createRootRoute, createRoute } from '@tanstack/react-router'
import { RootLayout } from './routes/__root'
import { IndexPage } from './routes/index-page'
import { ModelsPage } from './routes/models'
import { ChannelsPage } from './routes/channels'
import { ChannelConfigPage } from './routes/channel-config'
import { CredentialsPage } from './routes/credentials'
import { LogsPage } from './routes/logs'
import { ConfigPage } from './routes/config'
import { ConfigRawPage } from './routes/config-raw'
import { SkillsPage } from './routes/agent-skills'
import { ToolsPage } from './routes/agent-tools'
import { LauncherLoginPage } from './routes/launcher-login'

const rootRoute = createRootRoute({ component: RootLayout })

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: IndexPage })
const modelsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/models', component: ModelsPage })
const channelsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/channels', component: ChannelsPage })
const channelConfigRoute = createRoute({ getParentRoute: () => rootRoute, path: '/channels/$name', component: ChannelConfigPage })
const credentialsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/credentials', component: CredentialsPage })
const logsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/logs', component: LogsPage })
const configRoute = createRoute({ getParentRoute: () => rootRoute, path: '/config', component: ConfigPage })
const configRawRoute = createRoute({ getParentRoute: () => rootRoute, path: '/config/raw', component: ConfigRawPage })
const skillsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/agent/skills', component: SkillsPage })
const toolsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/agent/tools', component: ToolsPage })
const loginRoute = createRoute({ getParentRoute: () => rootRoute, path: '/launcher-login', component: LauncherLoginPage })

export const routeTree = rootRoute.addChildren([
  indexRoute,
  modelsRoute,
  channelsRoute,
  channelConfigRoute,
  credentialsRoute,
  logsRoute,
  configRoute,
  configRawRoute,
  skillsRoute,
  toolsRoute,
  loginRoute,
])
