/**
 * Dashboard system API handler
 * Ported from srcodes/picoclaw/web/backend/api/version.go + startup.go + launcher_config.go
 *
 * GET /api/system/version         — Build/version info
 * GET /api/system/autostart       — Auto-start status
 * PUT /api/system/autostart       — Enable/disable auto-start
 * GET /api/system/launcher-config — Launcher config
 * PUT /api/system/launcher-config — Update launcher config
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { platform } from 'node:os'
import type { SystemVersionInfo, AutoStartStatus, LauncherConfig } from './types.js'

export class SystemHandler {
  constructor(private readonly dataDir: string) {}

  private get launcherConfigPath(): string {
    return join(this.dataDir, 'launcher.json')
  }

  handleVersion(): Response {
    const info: SystemVersionInfo = {
      version: process.env.QUBIT_VERSION ?? '0.0.0-dev',
      git_commit: process.env.QUBIT_GIT_COMMIT,
      build_time: process.env.QUBIT_BUILD_TIME,
      runtime: `bun/${Bun.version}`,
    }
    return Response.json(info)
  }

  handleAutoStart(): Response {
    const status: AutoStartStatus = {
      enabled: false,
      supported: platform() === 'linux' || platform() === 'darwin',
      platform: platform(),
      message: 'Auto-start managed via systemd/launchd',
    }
    return Response.json(status)
  }

  handleSetAutoStart(request: Request): Response {
    // Auto-start configuration is OS-specific and not implemented in this port.
    // The original Go code managed .desktop files (Linux) and LaunchAgents (macOS).
    return Response.json({
      enabled: false,
      supported: true,
      platform: platform(),
      message: 'Not yet implemented for Bun runtime',
    })
  }

  async handleGetLauncherConfig(): Promise<Response> {
    const cfg = await this.loadLauncherConfig()
    return Response.json(cfg)
  }

  async handleSetLauncherConfig(request: Request): Promise<Response> {
    const body = (await request.json()) as Partial<LauncherConfig>
    const existing = await this.loadLauncherConfig()
    const merged: LauncherConfig = {
      port: body.port ?? existing.port,
      public: body.public ?? existing.public,
      allowed_cidrs: body.allowed_cidrs ?? existing.allowed_cidrs,
      launcher_token: body.launcher_token ?? existing.launcher_token,
    }
    if (merged.port < 1 || merged.port > 65535) {
      return Response.json({ error: 'Invalid port' }, { status: 400 })
    }
    await this.saveLauncherConfig(merged)
    return Response.json(merged)
  }

  private async loadLauncherConfig(): Promise<LauncherConfig> {
    try {
      return JSON.parse(await readFile(this.launcherConfigPath, 'utf-8'))
    } catch {
      return { port: 18789, public: false, allowed_cidrs: [], launcher_token: '' }
    }
  }

  private async saveLauncherConfig(cfg: LauncherConfig): Promise<void> {
    await mkdir(dirname(this.launcherConfigPath), { recursive: true })
    await writeFile(
      this.launcherConfigPath,
      JSON.stringify(cfg, null, 2),
      'utf-8',
    )
  }
}
