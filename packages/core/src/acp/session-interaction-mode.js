function normalizeText(value) {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
}
export function resolveAcpSessionInteractionMode(entry) {
    // Parent-owned oneshot ACP sessions are background work delegated from another session.
    // They should report back through the parent task notifier instead of speaking directly
    // on the user-facing channel themselves.
    if (entry?.acp?.mode !== "oneshot") {
        return "interactive";
    }
    if (normalizeText(entry.spawnedBy) || normalizeText(entry.parentSessionKey)) {
        return "parent-owned-background";
    }
    return "interactive";
}
export function isParentOwnedBackgroundAcpSession(entry) {
    return resolveAcpSessionInteractionMode(entry) === "parent-owned-background";
}
//# sourceMappingURL=session-interaction-mode.js.map