import type { QubitConfig } from "./config.js";
import type { MarkdownTableMode } from "./types.base.js";
export declare const DEFAULT_TABLE_MODES: Map<string, MarkdownTableMode>;
export declare function resolveMarkdownTableMode(params: {
    cfg?: Partial<QubitConfig>;
    channel?: string | null;
    accountId?: string | null;
}): MarkdownTableMode;
//# sourceMappingURL=markdown-tables.d.ts.map