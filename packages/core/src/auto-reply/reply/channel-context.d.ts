import type { QubitConfig } from "../../config/config.js";
type CommandSurfaceParams = {
    ctx: {
        OriginatingChannel?: string;
        Surface?: string;
        Provider?: string;
        AccountId?: string;
    };
    command: {
        channel?: string;
    };
};
type ChannelAccountParams = {
    cfg: QubitConfig;
    ctx: {
        OriginatingChannel?: string;
        Surface?: string;
        Provider?: string;
        AccountId?: string;
    };
    command: {
        channel?: string;
    };
};
export declare function resolveCommandSurfaceChannel(params: CommandSurfaceParams): string;
export declare function resolveChannelAccountId(params: ChannelAccountParams): string;
export {};
//# sourceMappingURL=channel-context.d.ts.map