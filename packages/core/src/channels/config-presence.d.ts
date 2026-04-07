import type { QubitConfig } from "../config/config.js";
type ChannelPresenceOptions = {
    includePersistedAuthState?: boolean;
};
export declare function hasMeaningfulChannelConfig(value: unknown): boolean;
export declare function listPotentialConfiguredChannelIds(cfg: QubitConfig, env?: NodeJS.ProcessEnv, options?: ChannelPresenceOptions): string[];
export declare function hasPotentialConfiguredChannels(cfg: QubitConfig | null | undefined, env?: NodeJS.ProcessEnv, options?: ChannelPresenceOptions): boolean;
export {};
//# sourceMappingURL=config-presence.d.ts.map