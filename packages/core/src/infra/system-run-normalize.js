import { mapAllowFromEntries } from "@qubit/core/plugin-sdk/channel-config-helpers";
export function normalizeNonEmptyString(value) {
    if (typeof value !== "string") {
        return null;
    }
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
}
export function normalizeStringArray(value) {
    return Array.isArray(value) ? mapAllowFromEntries(value) : [];
}
//# sourceMappingURL=system-run-normalize.js.map