type GoogleOauthApiKeyCredential = {
    type?: string;
    access?: string;
    projectId?: string;
};
export declare function parseGoogleOauthApiKey(apiKey: string): {
    token?: string;
    projectId?: string;
} | null;
export declare function formatGoogleOauthApiKey(cred: GoogleOauthApiKeyCredential): string;
export declare function parseGoogleUsageToken(apiKey: string): string;
export {};
//# sourceMappingURL=oauth-token-shared.d.ts.map