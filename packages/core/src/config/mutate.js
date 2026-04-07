import { readConfigFileSnapshotForWrite, resolveConfigSnapshotHash, writeConfigFile, } from "./io.js";
export class ConfigMutationConflictError extends Error {
    currentHash;
    constructor(message, params) {
        super(message);
        this.name = "ConfigMutationConflictError";
        this.currentHash = params.currentHash;
    }
}
function assertBaseHashMatches(snapshot, expectedHash) {
    const currentHash = resolveConfigSnapshotHash(snapshot) ?? null;
    if (expectedHash !== undefined && expectedHash !== currentHash) {
        throw new ConfigMutationConflictError("config changed since last load", {
            currentHash,
        });
    }
    return currentHash;
}
export async function replaceConfigFile(params) {
    const { snapshot, writeOptions } = await readConfigFileSnapshotForWrite();
    const previousHash = assertBaseHashMatches(snapshot, params.baseHash);
    await writeConfigFile(params.nextConfig, {
        ...writeOptions,
        ...params.writeOptions,
    });
    return {
        path: snapshot.path,
        previousHash,
        snapshot,
        nextConfig: params.nextConfig,
    };
}
export async function mutateConfigFile(params) {
    const { snapshot, writeOptions } = await readConfigFileSnapshotForWrite();
    const previousHash = assertBaseHashMatches(snapshot, params.baseHash);
    const baseConfig = params.base === "runtime" ? snapshot.runtimeConfig : snapshot.sourceConfig;
    const draft = structuredClone(baseConfig);
    const result = (await params.mutate(draft, { snapshot, previousHash }));
    await writeConfigFile(draft, {
        ...writeOptions,
        ...params.writeOptions,
    });
    return {
        path: snapshot.path,
        previousHash,
        snapshot,
        nextConfig: draft,
        result,
    };
}
//# sourceMappingURL=mutate.js.map