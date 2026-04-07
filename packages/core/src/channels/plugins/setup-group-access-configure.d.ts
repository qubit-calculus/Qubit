import type { QubitConfig } from "../../config/config.js";
import type { WizardPrompter } from "../../wizard/prompts.js";
import { type ChannelAccessPolicy } from "./setup-group-access.js";
export declare function configureChannelAccessWithAllowlist<TResolved>(params: {
    cfg: QubitConfig;
    prompter: WizardPrompter;
    label: string;
    currentPolicy: ChannelAccessPolicy;
    currentEntries: string[];
    placeholder: string;
    updatePrompt: boolean;
    skipAllowlistEntries?: boolean;
    setPolicy: (cfg: QubitConfig, policy: ChannelAccessPolicy) => QubitConfig;
    resolveAllowlist?: (params: {
        cfg: QubitConfig;
        entries: string[];
    }) => Promise<TResolved>;
    applyAllowlist?: (params: {
        cfg: QubitConfig;
        resolved: TResolved;
    }) => QubitConfig;
}): Promise<QubitConfig>;
//# sourceMappingURL=setup-group-access-configure.d.ts.map