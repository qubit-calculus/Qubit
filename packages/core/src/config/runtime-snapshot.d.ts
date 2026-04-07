import type { QubitConfig } from "./types.js";
export type RuntimeConfigSnapshotRefreshParams = {
    sourceConfig: QubitConfig;
};
export type RuntimeConfigSnapshotRefreshHandler = {
    refresh: (params: RuntimeConfigSnapshotRefreshParams) => boolean | Promise<boolean>;
    clearOnRefreshFailure?: () => void;
};
export declare function setRuntimeConfigSnapshot(config: QubitConfig, sourceConfig?: QubitConfig): void;
export declare function resetConfigRuntimeState(): void;
export declare function clearRuntimeConfigSnapshot(): void;
export declare function getRuntimeConfigSnapshot(): QubitConfig | null;
export declare function getRuntimeConfigSourceSnapshot(): QubitConfig | null;
export declare function setRuntimeConfigSnapshotRefreshHandler(refreshHandler: RuntimeConfigSnapshotRefreshHandler | null): void;
export declare function getRuntimeConfigSnapshotRefreshHandler(): RuntimeConfigSnapshotRefreshHandler | null;
//# sourceMappingURL=runtime-snapshot.d.ts.map