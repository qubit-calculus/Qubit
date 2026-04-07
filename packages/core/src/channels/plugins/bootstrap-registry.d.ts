import type { ChannelId, ChannelPlugin } from "./types.js";
export declare function listBootstrapChannelPlugins(): readonly ChannelPlugin[];
export declare function getBootstrapChannelPlugin(id: ChannelId): ChannelPlugin | undefined;
export declare function clearBootstrapChannelPluginCache(): void;
//# sourceMappingURL=bootstrap-registry.d.ts.map