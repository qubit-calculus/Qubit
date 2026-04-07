import { isTruthyEnvValue } from "../infra/env.js";
export const LIVE_OK_PROMPT = "Reply with the word ok.";
export function isLiveTestEnabled(extraEnvVars = [], env = process.env) {
    return [...extraEnvVars, "LIVE", "QUBIT_LIVE_TEST"].some((name) => isTruthyEnvValue(env[name]));
}
export function isLiveProfileKeyModeEnabled(env = process.env) {
    return isTruthyEnvValue(env.QUBIT_LIVE_REQUIRE_PROFILE_KEYS);
}
export function createSingleUserPromptMessage(content = LIVE_OK_PROMPT) {
    return [
        {
            role: "user",
            content,
            timestamp: Date.now(),
        },
    ];
}
export function extractNonEmptyAssistantText(content) {
    return content
        .filter((block) => block.type === "text")
        .map((block) => block.text?.trim() ?? "")
        .filter(Boolean)
        .join(" ");
}
//# sourceMappingURL=live-test-helpers.js.map