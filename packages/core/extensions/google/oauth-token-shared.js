export function parseGoogleOauthApiKey(apiKey) {
    try {
        const parsed = JSON.parse(apiKey);
        return {
            token: typeof parsed.token === "string" ? parsed.token : undefined,
            projectId: typeof parsed.projectId === "string" ? parsed.projectId : undefined,
        };
    }
    catch {
        return null;
    }
}
export function formatGoogleOauthApiKey(cred) {
    if (cred.type !== "oauth" || typeof cred.access !== "string" || !cred.access.trim()) {
        return "";
    }
    return JSON.stringify({
        token: cred.access,
        projectId: cred.projectId,
    });
}
export function parseGoogleUsageToken(apiKey) {
    const parsed = parseGoogleOauthApiKey(apiKey);
    if (parsed?.token) {
        return parsed.token;
    }
    // Keep the raw token when the stored credential is not a project-aware JSON payload.
    return apiKey;
}
//# sourceMappingURL=oauth-token-shared.js.map