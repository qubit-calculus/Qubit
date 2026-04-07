export declare const POSIX_QUBIT_TMP_DIR = "/tmp/qubit";
type ResolvePreferredQubitTmpDirOptions = {
    accessSync?: (path: string, mode?: number) => void;
    chmodSync?: (path: string, mode: number) => void;
    lstatSync?: (path: string) => {
        isDirectory(): boolean;
        isSymbolicLink(): boolean;
        mode?: number;
        uid?: number;
    };
    mkdirSync?: (path: string, opts: {
        recursive: boolean;
        mode?: number;
    }) => void;
    getuid?: () => number | undefined;
    tmpdir?: () => string;
    warn?: (message: string) => void;
};
export declare function resolvePreferredQubitTmpDir(options?: ResolvePreferredQubitTmpDirOptions): string;
export {};
//# sourceMappingURL=tmp-qubit-dir.d.ts.map