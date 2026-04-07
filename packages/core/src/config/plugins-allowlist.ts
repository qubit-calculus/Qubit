import type { QubitConfig } from "./config.js";

export function ensurePluginAllowlisted(cfg: QubitConfig, pluginId: string): QubitConfig {
  const allow = cfg.plugins?.allow;
  if (!Array.isArray(allow) || allow.includes(pluginId)) {
    return cfg;
  }
  return {
    ...cfg,
    plugins: {
      ...cfg.plugins,
      allow: [...allow, pluginId],
    },
  };
}
