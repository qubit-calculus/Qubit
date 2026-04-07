import { listKnownProviderAuthEnvVarNames, resolveProviderAuthEnvVarCandidates, } from "../secrets/provider-env-vars.js";
export function resolveProviderEnvApiKeyCandidates() {
    return resolveProviderAuthEnvVarCandidates();
}
export const PROVIDER_ENV_API_KEY_CANDIDATES = resolveProviderEnvApiKeyCandidates();
export function listKnownProviderEnvApiKeyNames() {
    return listKnownProviderAuthEnvVarNames();
}
//# sourceMappingURL=model-auth-env-vars.js.map