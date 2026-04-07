import type { qubitConfig } from "../config/config.js";
import type { WizardPrompter } from "../wizard/prompts.js";
import type { ProviderAuthMethod, ProviderPlugin, ProviderPluginWizardSetup } from "./types.js";
export declare const PROVIDER_PLUGIN_CHOICE_PREFIX = "provider-plugin:";
export type ProviderWizardOption = {
    value: string;
    label: string;
    hint?: string;
    groupId: string;
    groupLabel: string;
    groupHint?: string;
    onboardingScopes?: Array<"text-inference" | "image-generation">;
    assistantPriority?: number;
    assistantVisibility?: "visible" | "manual-only";
};
export type ProviderModelPickerEntry = {
    value: string;
    label: string;
    hint?: string;
};
export declare function buildProviderPluginMethodChoice(providerId: string, methodId: string): string;
export declare function resolveProviderWizardOptions(params: {
    config?: qubitConfig;
    workspaceDir?: string;
    env?: NodeJS.ProcessEnv;
}): ProviderWizardOption[];
export declare function resolveProviderModelPickerEntries(params: {
    config?: qubitConfig;
    workspaceDir?: string;
    env?: NodeJS.ProcessEnv;
}): ProviderModelPickerEntry[];
export declare function resolveProviderPluginChoice(params: {
    providers: ProviderPlugin[];
    choice: string;
}): {
    provider: ProviderPlugin;
    method: ProviderAuthMethod;
    wizard?: ProviderPluginWizardSetup;
} | null;
export declare function runProviderModelSelectedHook(params: {
    config: qubitConfig;
    model: string;
    prompter: WizardPrompter;
    agentDir?: string;
    workspaceDir?: string;
    env?: NodeJS.ProcessEnv;
}): Promise<void>;
//# sourceMappingURL=provider-wizard.d.ts.map