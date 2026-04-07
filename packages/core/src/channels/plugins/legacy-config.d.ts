import type { LegacyConfigRule } from "../../config/legacy.shared.js";
export declare function collectChannelLegacyConfigRules(): LegacyConfigRule[];
export declare function applyChannelDoctorCompatibilityMigrations(cfg: Record<string, unknown>): {
    next: Record<string, unknown>;
    changes: string[];
};
//# sourceMappingURL=legacy-config.d.ts.map