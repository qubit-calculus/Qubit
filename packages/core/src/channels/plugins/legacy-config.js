import { listBootstrapChannelPlugins } from "./bootstrap-registry.js";
export function collectChannelLegacyConfigRules() {
    return listBootstrapChannelPlugins().flatMap((plugin) => plugin.doctor?.legacyConfigRules ?? []);
}
export function applyChannelDoctorCompatibilityMigrations(cfg) {
    let nextCfg = cfg;
    const changes = [];
    for (const plugin of listBootstrapChannelPlugins()) {
        const mutation = plugin.doctor?.normalizeCompatibilityConfig?.({ cfg: nextCfg });
        if (!mutation || mutation.changes.length === 0) {
            continue;
        }
        nextCfg = mutation.config;
        changes.push(...mutation.changes);
    }
    return { next: nextCfg, changes };
}
//# sourceMappingURL=legacy-config.js.map