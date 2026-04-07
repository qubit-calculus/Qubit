import { CHAT_CHANNEL_ORDER } from "../channels/ids.js";
import { emptyChannelConfigSchema } from "../channels/plugins/config-schema.js";
import { buildAccountScopedDmSecurityPolicy } from "../channels/plugins/helpers.js";
import { createScopedAccountReplyToModeResolver, createTopLevelChannelReplyToModeResolver, } from "../channels/plugins/threading-helpers.js";
import { buildOutboundBaseSessionKey } from "../infra/outbound/base-session-key.js";
import { listBundledPluginMetadata } from "../plugins/bundled-plugin-metadata.js";
export { isSecretRef } from "../config/types.secrets.js";
function createInlineTextPairingAdapter(params) {
    return {
        idLabel: params.idLabel,
        normalizeAllowEntry: params.normalizeAllowEntry,
        notifyApproval: async (ctx) => {
            await params.notify({ ...ctx, message: params.message });
        },
    };
}
export { definePluginEntry } from "./plugin-entry.js";
export { buildPluginConfigSchema, emptyPluginConfigSchema } from "../plugins/config-schema.js";
export { KeyedAsyncQueue, enqueueKeyedTask } from "./keyed-async-queue.js";
export { createDedupeCache, resolveGlobalDedupeCache } from "../infra/dedupe.js";
export { generateSecureToken, generateSecureUuid } from "../infra/secure-random.js";
export { delegateCompactionToRuntime } from "../context-engine/delegate.js";
export { DEFAULT_ACCOUNT_ID, normalizeAccountId } from "../routing/session-key.js";
export { buildChannelConfigSchema, emptyChannelConfigSchema, } from "../channels/plugins/config-schema.js";
export { applyAccountNameToChannelSection, migrateBaseNameToDefaultAccount, } from "../channels/plugins/setup-helpers.js";
export { clearAccountEntryFields, deleteAccountFromConfigSection, setAccountEnabledInConfigSection, } from "../channels/plugins/config-helpers.js";
export { formatPairingApproveHint, parseOptionalDelimitedEntries, } from "../channels/plugins/helpers.js";
export { channelTargetSchema, channelTargetsSchema, optionalStringEnum, stringEnum, } from "../agents/schema/typebox.js";
export { DEFAULT_SECRET_FILE_MAX_BYTES, loadSecretFileSync, readSecretFileSync, tryReadSecretFileSync, } from "../infra/secret-file.js";
export { resolveGatewayBindUrl } from "../shared/gateway-bind-url.js";
export { resolveGatewayPort } from "../config/paths.js";
export { createSubsystemLogger } from "../logging/subsystem.js";
export { normalizeAtHashSlug, normalizeHyphenSlug } from "../shared/string-normalization.js";
export { createActionGate } from "../agents/tools/common.js";
export { jsonResult, readNumberParam, readReactionParams, readStringArrayParam, readStringParam, } from "../agents/tools/common.js";
export { parseStrictPositiveInteger } from "../infra/parse-finite-number.js";
export { isTrustedProxyAddress, resolveClientIp } from "../gateway/net.js";
export { formatZonedTimestamp } from "../infra/format-time/format-datetime.js";
export { ensureConfiguredAcpBindingReady } from "../acp/persistent-bindings.lifecycle.js";
export { resolveConfiguredAcpBindingRecord } from "../acp/persistent-bindings.resolve.js";
export { resolveTailnetHostWithRunner } from "../shared/tailscale-status.js";
export { buildAgentSessionKey, } from "../routing/resolve-route.js";
export { resolveThreadSessionKeys } from "../routing/session-key.js";
var cachedSdkChatChannelMeta;
var cachedSdkChatChannelIdSet;
function getSdkChatChannelIdSet() {
    cachedSdkChatChannelIdSet ??= new Set(CHAT_CHANNEL_ORDER);
    return cachedSdkChatChannelIdSet;
}
function toSdkChatChannelMeta(params) {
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
function buildChatChannelMetaById() {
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
        const rawId = channel.id?.trim();
        if (!rawId || !getSdkChatChannelIdSet().has(rawId)) {
            continue;
        }
        const id = rawId;
        entries.set(id, toSdkChatChannelMeta({
            id,
            channel,
        }));
    }
    return Object.freeze(Object.fromEntries(entries));
}
function resolveSdkChatChannelMeta(id) {
    cachedSdkChatChannelMeta ??= buildChatChannelMetaById();
    return cachedSdkChatChannelMeta[id];
}
export function getChatChannelMeta(id) {
    return resolveSdkChatChannelMeta(id);
}
/** Remove one of the known provider prefixes from a free-form target string. */
export function stripChannelTargetPrefix(raw, ...providers) {
    const trimmed = raw.trim();
    for (const provider of providers) {
        const prefix = `${provider.toLowerCase()}:`;
        if (trimmed.toLowerCase().startsWith(prefix)) {
            return trimmed.slice(prefix.length).trim();
        }
    }
    return trimmed;
}
/** Remove generic target-kind prefixes such as `user:` or `group:`. */
export function stripTargetKindPrefix(raw) {
    return raw.replace(/^(user|channel|group|conversation|room|dm):/i, "").trim();
}
/**
 * Build the canonical outbound session route payload returned by channel
 * message adapters.
 */
export function buildChannelOutboundSessionRoute(params) {
    const baseSessionKey = buildOutboundBaseSessionKey({
        cfg: params.cfg,
        agentId: params.agentId,
        channel: params.channel,
        accountId: params.accountId,
        peer: params.peer,
    });
    return {
        sessionKey: baseSessionKey,
        baseSessionKey,
        peer: params.peer,
        chatType: params.chatType,
        from: params.from,
        to: params.to,
        ...(params.threadId !== undefined ? { threadId: params.threadId } : {}),
    };
}
/**
 * Canonical entry helper for channel plugins.
 *
 * This wraps `definePluginEntry(...)`, registers the channel capability, and
 * optionally exposes extra full-runtime registration such as tools or gateway
 * handlers that only make sense outside setup-only registration modes.
 */
export function defineChannelPluginEntry({ id, name, description, plugin, configSchema, setRuntime, registerCliMetadata, registerFull, }) {
    const resolvedConfigSchema = typeof configSchema === "function"
        ? configSchema()
        : (configSchema ?? emptyChannelConfigSchema());
    const entry = {
        id,
        name,
        description,
        configSchema: resolvedConfigSchema,
        register(api) {
            if (api.registrationMode === "cli-metadata") {
                registerCliMetadata?.(api);
                return;
            }
            setRuntime?.(api.runtime);
            api.registerChannel({ plugin: plugin });
            if (api.registrationMode !== "full") {
                return;
            }
            registerCliMetadata?.(api);
            registerFull?.(api);
        },
    };
    return {
        ...entry,
        channelPlugin: plugin,
        ...(setRuntime ? { setChannelRuntime: setRuntime } : {}),
    };
}
/**
 * Minimal setup-entry helper for channels that ship a separate `setup-entry.ts`.
 *
 * The setup entry only needs to export `{ plugin }`, but using this helper
 * keeps the shape explicit in examples and generated typings.
 */
export function defineSetupPluginEntry(plugin) {
    return { plugin };
}
function createInlineAttachedChannelResultAdapter(params) {
    return {
        sendText: params.sendText
            ? async (ctx) => ({
                channel: params.channel,
                ...(await params.sendText(ctx)),
            })
            : undefined,
        sendMedia: params.sendMedia
            ? async (ctx) => ({
                channel: params.channel,
                ...(await params.sendMedia(ctx)),
            })
            : undefined,
        sendPoll: params.sendPoll
            ? async (ctx) => ({
                channel: params.channel,
                ...(await params.sendPoll(ctx)),
            })
            : undefined,
    };
}
function resolveChatChannelSecurity(security) {
    if (!security) {
        return undefined;
    }
    if (!("dm" in security)) {
        return security;
    }
    return {
        resolveDmPolicy: ({ cfg, accountId, account }) => buildAccountScopedDmSecurityPolicy({
            cfg,
            channelKey: security.dm.channelKey,
            accountId,
            fallbackAccountId: security.dm.resolveFallbackAccountId?.(account) ?? account.accountId,
            policy: security.dm.resolvePolicy(account),
            allowFrom: security.dm.resolveAllowFrom(account) ?? [],
            defaultPolicy: security.dm.defaultPolicy,
            allowFromPathSuffix: security.dm.allowFromPathSuffix,
            policyPathSuffix: security.dm.policyPathSuffix,
            approveChannelId: security.dm.approveChannelId,
            approveHint: security.dm.approveHint,
            normalizeEntry: security.dm.normalizeEntry,
        }),
        ...(security.collectWarnings ? { collectWarnings: security.collectWarnings } : {}),
        ...(security.collectAuditFindings
            ? { collectAuditFindings: security.collectAuditFindings }
            : {}),
    };
}
function resolveChatChannelPairing(pairing) {
    if (!pairing) {
        return undefined;
    }
    if (!("text" in pairing)) {
        return pairing;
    }
    return createInlineTextPairingAdapter(pairing.text);
}
function resolveChatChannelThreading(threading) {
    if (!threading) {
        return undefined;
    }
    if (!("topLevelReplyToMode" in threading) && !("scopedAccountReplyToMode" in threading)) {
        return threading;
    }
    let resolveReplyToMode;
    if ("topLevelReplyToMode" in threading) {
        resolveReplyToMode = createTopLevelChannelReplyToModeResolver(threading.topLevelReplyToMode);
    }
    else {
        resolveReplyToMode = createScopedAccountReplyToModeResolver(threading.scopedAccountReplyToMode);
    }
    return {
        ...threading,
        resolveReplyToMode,
    };
}
function resolveChatChannelOutbound(outbound) {
    if (!outbound) {
        return undefined;
    }
    if (!("attachedResults" in outbound)) {
        return outbound;
    }
    return {
        ...outbound.base,
        ...createInlineAttachedChannelResultAdapter(outbound.attachedResults),
    };
}
// Shared higher-level builder for chat-style channels that mostly compose
// scoped DM security, text pairing, reply threading, and attached send results.
export function createChatChannelPlugin(params) {
    return {
        ...params.base,
        conversationBindings: {
            supportsCurrentConversationBinding: true,
            ...params.base.conversationBindings,
        },
        ...(params.security ? { security: resolveChatChannelSecurity(params.security) } : {}),
        ...(params.pairing ? { pairing: resolveChatChannelPairing(params.pairing) } : {}),
        ...(params.threading ? { threading: resolveChatChannelThreading(params.threading) } : {}),
        ...(params.outbound ? { outbound: resolveChatChannelOutbound(params.outbound) } : {}),
    };
}
// Shared base object for channel plugins that only need to override a few optional surfaces.
export function createChannelPluginBase(params) {
    return {
        id: params.id,
        meta: {
            ...resolveSdkChatChannelMeta(params.id),
            ...params.meta,
        },
        ...(params.setupWizard ? { setupWizard: params.setupWizard } : {}),
        ...(params.capabilities ? { capabilities: params.capabilities } : {}),
        ...(params.commands ? { commands: params.commands } : {}),
        ...(params.doctor ? { doctor: params.doctor } : {}),
        ...(params.agentPrompt ? { agentPrompt: params.agentPrompt } : {}),
        ...(params.streaming ? { streaming: params.streaming } : {}),
        ...(params.reload ? { reload: params.reload } : {}),
        ...(params.gatewayMethods ? { gatewayMethods: params.gatewayMethods } : {}),
        ...(params.configSchema ? { configSchema: params.configSchema } : {}),
        ...(params.config ? { config: params.config } : {}),
        ...(params.security ? { security: params.security } : {}),
        ...(params.groups ? { groups: params.groups } : {}),
        setup: params.setup,
    };
}
//# sourceMappingURL=core.js.map