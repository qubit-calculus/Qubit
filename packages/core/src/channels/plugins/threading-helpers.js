export function createStaticReplyToModeResolver(mode) {
    return () => mode;
}
export function createTopLevelChannelReplyToModeResolver(channelId) {
    return ({ cfg }) => {
        const channelConfig = cfg.channels?.[channelId];
        return channelConfig?.replyToMode ?? "off";
    };
}
export function createScopedAccountReplyToModeResolver(params) {
    return ({ cfg, accountId, chatType }) => params.resolveReplyToMode(params.resolveAccount(cfg, accountId), chatType) ??
        params.fallback ??
        "off";
}
//# sourceMappingURL=threading-helpers.js.map