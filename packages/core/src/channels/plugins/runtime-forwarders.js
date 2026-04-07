async function resolveForwardedMethod(params) {
    const runtime = await params.getRuntime();
    const method = params.resolve(runtime);
    if (method) {
        return method;
    }
    throw new Error(params.unavailableMessage ?? "Runtime method is unavailable");
}
export function createRuntimeDirectoryLiveAdapter(params) {
    return {
        listPeersLive: params.listPeersLive
            ? async (ctx) => await (await resolveForwardedMethod({
                getRuntime: params.getRuntime,
                resolve: params.listPeersLive,
            }))(ctx)
            : undefined,
        listGroupsLive: params.listGroupsLive
            ? async (ctx) => await (await resolveForwardedMethod({
                getRuntime: params.getRuntime,
                resolve: params.listGroupsLive,
            }))(ctx)
            : undefined,
        listGroupMembers: params.listGroupMembers
            ? async (ctx) => await (await resolveForwardedMethod({
                getRuntime: params.getRuntime,
                resolve: params.listGroupMembers,
            }))(ctx)
            : undefined,
    };
}
export function createRuntimeOutboundDelegates(params) {
    return {
        sendText: params.sendText
            ? async (ctx) => await (await resolveForwardedMethod({
                getRuntime: params.getRuntime,
                resolve: params.sendText.resolve,
                unavailableMessage: params.sendText.unavailableMessage,
            }))(ctx)
            : undefined,
        sendMedia: params.sendMedia
            ? async (ctx) => await (await resolveForwardedMethod({
                getRuntime: params.getRuntime,
                resolve: params.sendMedia.resolve,
                unavailableMessage: params.sendMedia.unavailableMessage,
            }))(ctx)
            : undefined,
        sendPoll: params.sendPoll
            ? async (ctx) => await (await resolveForwardedMethod({
                getRuntime: params.getRuntime,
                resolve: params.sendPoll.resolve,
                unavailableMessage: params.sendPoll.unavailableMessage,
            }))(ctx)
            : undefined,
    };
}
//# sourceMappingURL=runtime-forwarders.js.map