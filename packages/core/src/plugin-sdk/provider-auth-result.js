import { buildAuthProfileId } from "../agents/auth-profiles/identity.js";
/** Build the standard auth result payload for OAuth-style provider login flows. */
export function buildOauthProviderAuthResult(params) {
    const email = params.email ?? undefined;
    const displayName = params.displayName ?? undefined;
    const profileId = buildAuthProfileId({
        providerId: params.providerId,
        profilePrefix: params.profilePrefix,
        profileName: params.profileName ?? email,
    });
    const credential = {
        type: "oauth",
        provider: params.providerId,
        access: params.access,
        ...(params.refresh ? { refresh: params.refresh } : {}),
        ...(Number.isFinite(params.expires) ? { expires: params.expires } : {}),
        ...(email ? { email } : {}),
        ...(displayName ? { displayName } : {}),
        ...params.credentialExtra,
    };
    return {
        profiles: [{ profileId, credential }],
        configPatch: params.configPatch ??
            {
                agents: {
                    defaults: {
                        models: {
                            [params.defaultModel]: {},
                        },
                    },
                },
            },
        defaultModel: params.defaultModel,
        notes: params.notes,
    };
}
//# sourceMappingURL=provider-auth-result.js.map