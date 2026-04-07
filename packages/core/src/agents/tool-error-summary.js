const EXEC_LIKE_TOOL_NAMES = new Set(["exec", "bash"]);
export function isExecLikeToolName(toolName) {
    return EXEC_LIKE_TOOL_NAMES.has(toolName.trim().toLowerCase());
}
//# sourceMappingURL=tool-error-summary.js.map