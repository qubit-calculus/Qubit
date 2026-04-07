import type { QubitConfig } from "../config/config.js";
export declare function getScopedChannelsCommandSecretTargets(params: {
    config: QubitConfig;
    channel?: string | null;
    accountId?: string | null;
}): {
    targetIds: Set<string>;
    allowedPaths?: Set<string>;
};
export declare function getQrRemoteCommandSecretTargetIds(): Set<string>;
export declare function getChannelsCommandSecretTargetIds(): Set<string>;
export declare function getModelsCommandSecretTargetIds(): Set<string>;
export declare function getAgentRuntimeCommandSecretTargetIds(): Set<string>;
export declare function getStatusCommandSecretTargetIds(): Set<string>;
export declare function getSecurityAuditCommandSecretTargetIds(): Set<string>;
//# sourceMappingURL=command-secret-targets.d.ts.map