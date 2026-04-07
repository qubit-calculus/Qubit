import type { QubitConfig } from "../config/config.js";
import type { SessionMaintenanceWarning } from "../config/sessions/store-maintenance.js";
import type { SessionEntry } from "../config/sessions/types.js";
type WarningParams = {
    cfg: QubitConfig;
    sessionKey: string;
    entry: SessionEntry;
    warning: SessionMaintenanceWarning;
};
declare function resetSessionMaintenanceWarningForTests(): void;
export declare const __testing: {
    readonly resetSessionMaintenanceWarningForTests: typeof resetSessionMaintenanceWarningForTests;
};
export declare function deliverSessionMaintenanceWarning(params: WarningParams): Promise<void>;
export {};
//# sourceMappingURL=session-maintenance-warning.d.ts.map