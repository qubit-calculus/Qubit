import { getRuntimeConfigSnapshot, type qubitConfig } from "../../config/config.js";

export function resolveSkillRuntimeConfig(config?: qubitConfig): qubitConfig | undefined {
  return getRuntimeConfigSnapshot() ?? config;
}
