import type { QubitConfig } from "../config/config.js";
import type { SpeechProviderPlugin } from "../plugins/types.js";
import type { SpeechProviderId } from "./provider-types.js";
export declare function normalizeSpeechProviderId(providerId: string | undefined): SpeechProviderId | undefined;
export declare function listSpeechProviders(cfg?: QubitConfig): SpeechProviderPlugin[];
export declare function getSpeechProvider(providerId: string | undefined, cfg?: QubitConfig): SpeechProviderPlugin | undefined;
export declare function canonicalizeSpeechProviderId(providerId: string | undefined, cfg?: QubitConfig): SpeechProviderId | undefined;
//# sourceMappingURL=provider-registry.d.ts.map