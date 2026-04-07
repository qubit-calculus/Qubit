import type { QubitConfig } from "../../config/config.js";
import type { AuthProfileStore } from "./types.js";
type OAuthSecretRefPolicyViolation = {
    profileId: string;
    path: string;
    reason: string;
};
export declare function collectOAuthSecretRefPolicyViolations(params: {
    store: AuthProfileStore;
    cfg?: QubitConfig;
    profileIds?: Iterable<string>;
}): OAuthSecretRefPolicyViolation[];
export declare function assertNoOAuthSecretRefPolicyViolations(params: {
    store: AuthProfileStore;
    cfg?: QubitConfig;
    profileIds?: Iterable<string>;
    context?: string;
}): void;
export {};
//# sourceMappingURL=policy.d.ts.map