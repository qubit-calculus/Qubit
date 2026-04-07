export declare function normalizeStringList(input: unknown): string[];
export declare function getFrontmatterString(frontmatter: Record<string, unknown>, key: string): string | undefined;
export declare function parseFrontmatterBool(value: string | undefined, fallback: boolean): boolean;
export declare function resolveQubitManifestBlock(params: {
    frontmatter: Record<string, unknown>;
    key?: string;
}): Record<string, unknown> | undefined;
export type QubitManifestRequires = {
    bins: string[];
    anyBins: string[];
    env: string[];
    config: string[];
};
export declare function resolveQubitManifestRequires(metadataObj: Record<string, unknown>): QubitManifestRequires | undefined;
export declare function resolveQubitManifestInstall<T>(metadataObj: Record<string, unknown>, parseInstallSpec: (input: unknown) => T | undefined): T[];
export declare function resolveQubitManifestOs(metadataObj: Record<string, unknown>): string[];
export type ParsedQubitManifestInstallBase = {
    raw: Record<string, unknown>;
    kind: string;
    id?: string;
    label?: string;
    bins?: string[];
};
export declare function parseQubitManifestInstallBase(input: unknown, allowedKinds: readonly string[]): ParsedQubitManifestInstallBase | undefined;
export declare function applyQubitManifestInstallCommonFields<T extends {
    id?: string;
    label?: string;
    bins?: string[];
}>(spec: T, parsed: Pick<ParsedQubitManifestInstallBase, "id" | "label" | "bins">): T;
//# sourceMappingURL=frontmatter.d.ts.map