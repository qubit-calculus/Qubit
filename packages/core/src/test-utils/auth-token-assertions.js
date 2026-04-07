import { expect } from "vitest";
export function expectGeneratedTokenPersistedToGatewayAuth(params) {
    expect(params.generatedToken).toMatch(/^[0-9a-f]{48}$/);
    expect(params.authToken).toBe(params.generatedToken);
    expect(params.persistedConfig?.gateway?.auth?.mode).toBe("token");
    expect(params.persistedConfig?.gateway?.auth?.token).toBe(params.generatedToken);
}
//# sourceMappingURL=auth-token-assertions.js.map