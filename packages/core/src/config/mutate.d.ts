import { type ConfigWriteOptions } from "./io.js";
import type { ConfigFileSnapshot, QubitConfig } from "./types.js";
export type ConfigMutationBase = "runtime" | "source";
export declare class ConfigMutationConflictError extends Error {
    readonly currentHash: string | null;
    constructor(message: string, params: {
        currentHash: string | null;
    });
}
export type ConfigReplaceResult = {
    path: string;
    previousHash: string | null;
    snapshot: ConfigFileSnapshot;
    nextConfig: QubitConfig;
};
export declare function replaceConfigFile(params: {
    nextConfig: QubitConfig;
    baseHash?: string;
    writeOptions?: ConfigWriteOptions;
}): Promise<ConfigReplaceResult>;
export declare function mutateConfigFile<T = void>(params: {
    base?: ConfigMutationBase;
    baseHash?: string;
    writeOptions?: ConfigWriteOptions;
    mutate: (draft: QubitConfig, context: {
        snapshot: ConfigFileSnapshot;
        previousHash: string | null;
    }) => Promise<T | void> | T | void;
}): Promise<ConfigReplaceResult & {
    result: T | undefined;
}>;
//# sourceMappingURL=mutate.d.ts.map