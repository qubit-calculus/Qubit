export declare const SYSTEM_PROMPT_CACHE_BOUNDARY = "\n<!-- QUBIT_CACHE_BOUNDARY -->\n";
export declare function stripSystemPromptCacheBoundary(text: string): string;
export declare function splitSystemPromptCacheBoundary(text: string): {
    stablePrefix: string;
    dynamicSuffix: string;
} | undefined;
export declare function prependSystemPromptAdditionAfterCacheBoundary(params: {
    systemPrompt: string;
    systemPromptAddition?: string;
}): string;
//# sourceMappingURL=system-prompt-cache-boundary.d.ts.map