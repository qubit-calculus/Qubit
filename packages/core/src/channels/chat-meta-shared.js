import { listBundledPluginMetadata } from "../plugins/bundled-plugin-metadata.js";
import { CHAT_CHANNEL_ORDER } from "./ids.js";
const CHAT_CHANNEL_ID_SET = new Set(CHAT_CHANNEL_ORDER);
function toChatChannelMeta(params) {
    const label = params.channel.label?.trim();
    if (!label) {
        throw new Error(`Missing label for bundled chat channel "${params.id}"`);
    }
    return {
        id: params.id,
        label,
        selectionLabel: params.channel.selectionLabel?.trim() || label,
        docsPath: params.channel.docsPath?.trim() || `/channels/${params.id}`,
        docsLabel: params.channel.docsLabel?.trim() || undefined,
        blurb: params.channel.blurb?.trim() || "",
        ...(params.channel.aliases?.length ? { aliases: params.channel.aliases } : {}),
        ...(params.channel.order !== undefined ? { order: params.channel.order } : {}),
        ...(params.channel.selectionDocsPrefix !== undefined
            ? { selectionDocsPrefix: params.channel.selectionDocsPrefix }
            : {}),
        ...(params.channel.selectionDocsOmitLabel !== undefined
            ? { selectionDocsOmitLabel: params.channel.selectionDocsOmitLabel }
            : {}),
        ...(params.channel.selectionExtras?.length
            ? { selectionExtras: params.channel.selectionExtras }
            : {}),
        ...(params.channel.detailLabel?.trim()
            ? { detailLabel: params.channel.detailLabel.trim() }
            : {}),
        ...(params.channel.systemImage?.trim()
            ? { systemImage: params.channel.systemImage.trim() }
            : {}),
        ...(params.channel.markdownCapable !== undefined
            ? { markdownCapable: params.channel.markdownCapable }
            : {}),
        ...(params.channel.showConfigured !== undefined
            ? { showConfigured: params.channel.showConfigured }
            : {}),
        ...(params.channel.quickstartAllowFrom !== undefined
            ? { quickstartAllowFrom: params.channel.quickstartAllowFrom }
            : {}),
        ...(params.channel.forceAccountBinding !== undefined
            ? { forceAccountBinding: params.channel.forceAccountBinding }
            : {}),
        ...(params.channel.preferSessionLookupForAnnounceTarget !== undefined
            ? {
                preferSessionLookupForAnnounceTarget: params.channel.preferSessionLookupForAnnounceTarget,
            }
            : {}),
        ...(params.channel.preferOver?.length ? { preferOver: params.channel.preferOver } : {}),
    };
}
export function buildChatChannelMetaById() {
    const entries = new Map();
    for (const entry of listBundledPluginMetadata({
        includeChannelConfigs: true,
        includeSyntheticChannelConfigs: false,
    })) {
        const channel = entry.packageManifest && "channel" in entry.packageManifest
            ? entry.packageManifest.channel
            : undefined;
        if (!channel) {
            continue;
        }
        const rawId = channel?.id?.trim();
        if (!rawId || !CHAT_CHANNEL_ID_SET.has(rawId)) {
            continue;
        }
        const id = rawId;
        entries.set(id, toChatChannelMeta({
            id,
            channel,
        }));
    }
    return Object.freeze(Object.fromEntries(entries));
}
//# sourceMappingURL=chat-meta-shared.js.map