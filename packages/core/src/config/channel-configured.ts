import { hasMeaningfulChannelConfig } from "../channels/config-presence.js";
import { getBootstrapChannelPlugin } from "../channels/plugins/bootstrap-registry.js";
import { isRecord } from "../utils.js";
import type { QubitConfig } from "./config.js";

function resolveChannelConfig(
  cfg: QubitConfig,
  channelId: string,
): Record<string, unknown> | null {
  const channels = cfg.channels as Record<string, unknown> | undefined;
  const entry = channels?.[channelId];
  return isRecord(entry) ? entry : null;
}

function isGenericChannelConfigured(cfg: QubitConfig, channelId: string): boolean {
  const entry = resolveChannelConfig(cfg, channelId);
  return hasMeaningfulChannelConfig(entry);
}

export function isChannelConfigured(
  cfg: QubitConfig,
  channelId: string,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const plugin = getBootstrapChannelPlugin(channelId);
  const pluginConfigured = plugin?.config?.hasConfiguredState?.({ cfg, env });
  if (pluginConfigured) {
    return true;
  }
  const pluginPersistedAuthState = plugin?.config?.hasPersistedAuthState?.({ cfg, env });
  if (pluginPersistedAuthState) {
    return true;
  }
  return isGenericChannelConfigured(cfg, channelId);
}
