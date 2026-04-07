import type { ChannelDirectoryEntryKind, ChannelId } from "../../channels/plugins/types.js";
import type { QubitConfig } from "../../config/config.js";
export type DirectoryCacheKey = {
    channel: ChannelId;
    accountId?: string | null;
    kind: ChannelDirectoryEntryKind;
    source: "cache" | "live";
    signature?: string | null;
};
export declare function buildDirectoryCacheKey(key: DirectoryCacheKey): string;
export declare class DirectoryCache<T> {
    private readonly ttlMs;
    private readonly cache;
    private lastConfigRef;
    private readonly maxSize;
    constructor(ttlMs: number, maxSize?: number);
    get(key: string, cfg: QubitConfig): T | undefined;
    set(key: string, value: T, cfg: QubitConfig): void;
    clearMatching(match: (key: string) => boolean): void;
    clear(cfg?: QubitConfig): void;
    private resetIfConfigChanged;
    private pruneExpired;
    private evictToMaxSize;
}
//# sourceMappingURL=directory-cache.d.ts.map