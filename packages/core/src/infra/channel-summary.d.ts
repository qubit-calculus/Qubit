import { type QubitConfig } from "../config/config.js";
export type ChannelSummaryOptions = {
    colorize?: boolean;
    includeAllowFrom?: boolean;
    sourceConfig?: QubitConfig;
};
export declare function buildChannelSummary(cfg?: QubitConfig, options?: ChannelSummaryOptions): Promise<string[]>;
//# sourceMappingURL=channel-summary.d.ts.map