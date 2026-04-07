export const createTestRegistry = (channels = []) => ({
    plugins: [],
    tools: [],
    hooks: [],
    typedHooks: [],
    channels: channels,
    channelSetups: channels.map((entry) => ({
        pluginId: entry.pluginId,
        plugin: entry.plugin,
        source: entry.source,
        enabled: true,
    })),
    providers: [],
    speechProviders: [],
    realtimeTranscriptionProviders: [],
    realtimeVoiceProviders: [],
    mediaUnderstandingProviders: [],
    imageGenerationProviders: [],
    videoGenerationProviders: [],
    webFetchProviders: [],
    webSearchProviders: [],
    gatewayHandlers: {},
    httpRoutes: [],
    cliRegistrars: [],
    services: [],
    commands: [],
    conversationBindingResolvedHandlers: [],
    diagnostics: [],
});
export const createChannelTestPluginBase = (params) => ({
    id: params.id,
    meta: {
        id: params.id,
        label: params.label ?? String(params.id),
        selectionLabel: params.label ?? String(params.id),
        docsPath: params.docsPath ?? `/channels/${params.id}`,
        blurb: "test stub.",
        ...(params.markdownCapable !== undefined ? { markdownCapable: params.markdownCapable } : {}),
    },
    capabilities: params.capabilities ?? { chatTypes: ["direct"] },
    config: {
        listAccountIds: () => ["default"],
        resolveAccount: () => ({}),
        ...params.config,
    },
});
export const createMSTeamsTestPluginBase = () => {
    const base = createChannelTestPluginBase({
        id: "msteams",
        label: "Microsoft Teams",
        docsPath: "/channels/msteams",
        config: { listAccountIds: () => [], resolveAccount: () => ({}) },
    });
    return {
        ...base,
        meta: {
            ...base.meta,
            selectionLabel: "Microsoft Teams (Bot Framework)",
            blurb: "Teams SDK; enterprise support.",
            aliases: ["teams"],
        },
    };
};
export const createMSTeamsTestPlugin = (params) => {
    const base = createMSTeamsTestPluginBase();
    return {
        ...base,
        meta: {
            ...base.meta,
            ...(params?.aliases ? { aliases: params.aliases } : {}),
        },
        ...(params?.outbound ? { outbound: params.outbound } : {}),
    };
};
export const createOutboundTestPlugin = (params) => ({
    ...createChannelTestPluginBase({
        id: params.id,
        label: params.label,
        docsPath: params.docsPath,
        capabilities: params.capabilities,
        config: { listAccountIds: () => [] },
    }),
    outbound: params.outbound,
    ...(params.messaging ? { messaging: params.messaging } : {}),
});
export const createBindingResolverTestPlugin = (params) => ({
    ...createChannelTestPluginBase({
        id: params.id,
        label: params.label,
        docsPath: params.docsPath,
        capabilities: params.capabilities,
        config: params.config,
    }),
    ...(params.resolveBindingAccountId
        ? {
            setup: {
                resolveBindingAccountId: params.resolveBindingAccountId,
            },
        }
        : {}),
});
//# sourceMappingURL=channel-plugins.js.map