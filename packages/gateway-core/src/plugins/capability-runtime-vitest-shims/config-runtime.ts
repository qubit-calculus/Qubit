import { resolveActiveTalkProviderConfig } from "../../config/talk.js";
import type { qubitConfig } from "../../config/types.js";

export { resolveActiveTalkProviderConfig };

export function getRuntimeConfigSnapshot(): qubitConfig | null {
  return null;
}
