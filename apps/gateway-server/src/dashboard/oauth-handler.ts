/**
 * Dashboard OAuth API handler
 * Ported from srcodes/picoclaw/web/backend/api/oauth.go
 *
 * GET  /api/oauth/providers        — List provider statuses
 * POST /api/oauth/login            — Start login flow
 * GET  /api/oauth/flows/:id        — Get flow state
 * POST /api/oauth/flows/:id/poll   — Poll device code flow
 * POST /api/oauth/logout           — Logout from provider
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import type { OAuthProvider, OAuthProviderStatus, OAuthFlowState } from './types.js'

interface StoredCredential {
  provider: OAuthProvider
  token: string
  expires_at?: string
  email?: string
  method?: string
}

export class OAuthHandler {
  private flows = new Map<string, OAuthFlowState>()

  constructor(private readonly dataDir: string) {}

  private get credentialsPath(): string {
    return join(this.dataDir, 'credentials.json')
  }

  async handleProviders(): Promise<Response> {
    const stored = await this.loadCredentials()
    const providers: OAuthProviderStatus[] = [
      this.buildProviderStatus('openai', 'OpenAI', stored),
      this.buildProviderStatus('anthropic', 'Anthropic', stored),
      this.buildProviderStatus('google', 'Google AI', stored),
    ]
    return Response.json({ providers })
  }

  async handleLogin(request: Request): Promise<Response> {
    const body = (await request.json()) as {
      provider: OAuthProvider
      method: string
      token?: string
    }
    const { provider, method, token } = body

    if (method === 'token' && token) {
      const creds = await this.loadCredentials()
      creds[provider] = { provider, token, method: 'token' }
      await this.saveCredentials(creds)
      return Response.json({ status: 'ok', provider, method })
    }

    // For browser/device_code flows, create a pending flow
    const flowId = crypto.randomUUID()
    const flow: OAuthFlowState = {
      flow_id: flowId,
      provider,
      method: method as OAuthFlowState['method'],
      status: 'pending',
    }
    this.flows.set(flowId, flow)
    return Response.json({
      status: 'pending',
      provider,
      method,
      flow_id: flowId,
    })
  }

  handleGetFlow(flowId: string): Response {
    const flow = this.flows.get(flowId)
    if (!flow) {
      return Response.json({ error: 'Flow not found' }, { status: 404 })
    }
    return Response.json(flow)
  }

  handlePollFlow(flowId: string): Response {
    const flow = this.flows.get(flowId)
    if (!flow) {
      return Response.json({ error: 'Flow not found' }, { status: 404 })
    }
    // In a real implementation, this would poll the OAuth provider
    return Response.json(flow)
  }

  async handleLogout(request: Request): Promise<Response> {
    const { provider } = (await request.json()) as { provider: OAuthProvider }
    const creds = await this.loadCredentials()
    delete creds[provider]
    await this.saveCredentials(creds)
    return Response.json({ status: 'ok', provider })
  }

  private buildProviderStatus(
    provider: OAuthProvider,
    displayName: string,
    stored: Record<string, StoredCredential>,
  ): OAuthProviderStatus {
    const cred = stored[provider]
    return {
      provider,
      display_name: displayName,
      methods: ['token', 'browser'] as OAuthProviderStatus['methods'],
      logged_in: !!cred,
      status: cred ? 'connected' : 'not_logged_in',
      auth_method: cred?.method,
      email: cred?.email,
    }
  }

  private async loadCredentials(): Promise<Record<string, StoredCredential>> {
    try {
      return JSON.parse(await readFile(this.credentialsPath, 'utf-8'))
    } catch {
      return {}
    }
  }

  private async saveCredentials(
    creds: Record<string, StoredCredential>,
  ): Promise<void> {
    await mkdir(dirname(this.credentialsPath), { recursive: true })
    await writeFile(
      this.credentialsPath,
      JSON.stringify(creds, null, 2),
      'utf-8',
    )
  }
}
