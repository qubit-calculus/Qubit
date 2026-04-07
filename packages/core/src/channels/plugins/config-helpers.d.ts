import type { QubitConfig } from "../../config/config.js";
export declare function setAccountEnabledInConfigSection(params: {
    cfg: QubitConfig;
    sectionKey: string;
    accountId: string;
    enabled: boolean;
    allowTopLevel?: boolean;
}): QubitConfig;
export declare function deleteAccountFromConfigSection(params: {
    cfg: QubitConfig;
    sectionKey: string;
    accountId: string;
    clearBaseFields?: string[];
}): QubitConfig;
export declare function clearAccountEntryFields<TAccountEntry extends object>(params: {
    accounts?: Record<string, TAccountEntry>;
    accountId: string;
    fields: string[];
    isValueSet?: (value: unknown) => boolean;
    markClearedOnFieldPresence?: boolean;
}): {
    nextAccounts?: Record<string, TAccountEntry>;
    changed: boolean;
    cleared: boolean;
};
//# sourceMappingURL=config-helpers.d.ts.map