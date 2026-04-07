import type { QubitConfig } from "../../config/config.js";
/**
 * Explicit per-agent skills win when present; otherwise fall back to shared defaults.
 * Unknown agent ids also fall back to defaults so legacy/unresolved callers do not widen access.
 */
export declare function resolveEffectiveAgentSkillFilter(cfg: QubitConfig | undefined, agentId: string | undefined): string[] | undefined;
//# sourceMappingURL=agent-filter.d.ts.map