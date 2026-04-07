import type { QubitConfig } from "../../config/config.js";
import type { AuthProfileStore } from "./types.js";
export declare function buildAuthProfileId(params: {
    providerId: string;
    profileName?: string | null;
    profilePrefix?: string;
}): string;
export declare function resolveAuthProfileMetadata(params: {
    cfg?: QubitConfig;
    store?: AuthProfileStore;
    profileId: string;
}): {
    displayName?: string;
    email?: string;
};
//# sourceMappingURL=identity.d.ts.map