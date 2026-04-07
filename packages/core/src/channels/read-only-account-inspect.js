import { getChannelPlugin } from "./plugins/registry.js";
export async function inspectReadOnlyChannelAccount(params) {
    const inspectAccount = getChannelPlugin(params.channelId)?.config.inspectAccount;
    if (!inspectAccount) {
        return null;
    }
    return (await Promise.resolve(inspectAccount(params.cfg, params.accountId)));
}
//# sourceMappingURL=read-only-account-inspect.js.map