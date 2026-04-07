import { getRuntimeConfigSnapshot, type QubitConfig } from "../../config/config.js";

export function resolveSkillRuntimeConfig(config?: QubitConfig): QubitConfig | undefined {
  return getRuntimeConfigSnapshot() ?? config;
}
