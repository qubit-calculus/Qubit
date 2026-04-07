import { listBootstrapChannelPlugins } from "../channels/plugins/bootstrap-registry.js";
import { normalizeChannelId } from "../channels/plugins/index.js";
import { resolveAccountEntry } from "../routing/account-lookup.js";
import { normalizeAccountId } from "../routing/session-key.js";
function buildDefaultTableModes() {
    return new Map(listBootstrapChannelPlugins()
        .flatMap((plugin) => {
        const defaultMarkdownTableMode = plugin.messaging?.defaultMarkdownTableMode;
        return defaultMarkdownTableMode ? [[plugin.id, defaultMarkdownTableMode]] : [];
    })
        .toSorted(([left], [right]) => left.localeCompare(right)));
}
let cachedDefaultTableModes = null;
function getDefaultTableModes() {
    cachedDefaultTableModes ??= buildDefaultTableModes();
    return cachedDefaultTableModes;
}
export const DEFAULT_TABLE_MODES = getDefaultTableModes();
const isMarkdownTableMode = (value) => value === "off" || value === "bullets" || value === "code" || value === "block";
function resolveMarkdownModeFromSection(section, accountId) {
    if (!section) {
        return undefined;
    }
    const normalizedAccountId = normalizeAccountId(accountId);
    const accounts = section.accounts;
    if (accounts && typeof accounts === "object") {
        const match = resolveAccountEntry(accounts, normalizedAccountId);
        const matchMode = match?.markdown?.tables;
        if (isMarkdownTableMode(matchMode)) {
            return matchMode;
        }
    }
    const sectionMode = section.markdown?.tables;
    return isMarkdownTableMode(sectionMode) ? sectionMode : undefined;
}
export function resolveMarkdownTableMode(params) {
    const channel = normalizeChannelId(params.channel);
    const defaultMode = channel ? (DEFAULT_TABLE_MODES.get(channel) ?? "code") : "code";
    if (!channel || !params.cfg) {
        return defaultMode;
    }
    const channelsConfig = params.cfg.channels;
    const section = (channelsConfig?.[channel] ??
        params.cfg?.[channel]);
    const resolved = resolveMarkdownModeFromSection(section, params.accountId) ?? defaultMode;
    // "block" stays schema-valid for the shared markdown seam, but this PR
    // keeps runtime delivery on safe text rendering until Slack send support lands.
    return resolved === "block" ? "code" : resolved;
}
//# sourceMappingURL=markdown-tables.js.map