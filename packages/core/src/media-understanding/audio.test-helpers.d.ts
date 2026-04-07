import type { FetchMock } from "../test-utils/fetch-mock.js";
export declare function resolveRequestUrl(input: RequestInfo | URL): string;
export declare function installPinnedHostnameTestHooks(): void;
export declare function createAuthCaptureJsonFetch(responseBody: unknown): {
    fetchFn: FetchMock;
    getAuthHeader: () => string | null;
};
export declare function createRequestCaptureJsonFetch(responseBody: unknown): {
    fetchFn: FetchMock;
    getRequest: () => {
        url: string | null;
        init: RequestInit | undefined;
    };
};
//# sourceMappingURL=audio.test-helpers.d.ts.map