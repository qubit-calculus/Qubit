export type QubitVersion = {
    major: number;
    minor: number;
    patch: number;
    revision: number | null;
    prerelease: string[] | null;
};
export declare function parseQubitVersion(raw: string | null | undefined): QubitVersion | null;
export declare function normalizeQubitVersionBase(raw: string | null | undefined): string | null;
export declare function isSameQubitStableFamily(a: string | null | undefined, b: string | null | undefined): boolean;
export declare function compareQubitVersions(a: string | null | undefined, b: string | null | undefined): number | null;
export declare function shouldWarnOnTouchedVersion(current: string | null | undefined, touched: string | null | undefined): boolean;
//# sourceMappingURL=version.d.ts.map