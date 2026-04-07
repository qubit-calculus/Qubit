import type { QubitConfig } from "./types.js";
export type DuplicateAgentDir = {
    agentDir: string;
    agentIds: string[];
};
export declare class DuplicateAgentDirError extends Error {
    readonly duplicates: DuplicateAgentDir[];
    constructor(duplicates: DuplicateAgentDir[]);
}
export declare function findDuplicateAgentDirs(cfg: QubitConfig, deps?: {
    env?: NodeJS.ProcessEnv;
    homedir?: () => string;
}): DuplicateAgentDir[];
export declare function formatDuplicateAgentDirError(dups: DuplicateAgentDir[]): string;
//# sourceMappingURL=agent-dirs.d.ts.map