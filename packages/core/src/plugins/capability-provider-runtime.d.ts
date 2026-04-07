import type { qubitConfig } from "../config/config.js";
import type { PluginRegistry } from "./registry.js";
type CapabilityProviderRegistryKey = "speechProviders" | "realtimeTranscriptionProviders" | "realtimeVoiceProviders" | "mediaUnderstandingProviders" | "imageGenerationProviders" | "videoGenerationProviders";
type CapabilityProviderForKey<K extends CapabilityProviderRegistryKey> = PluginRegistry[K][number] extends {
    provider: infer T;
} ? T : never;
export declare function resolvePluginCapabilityProviders<K extends CapabilityProviderRegistryKey>(params: {
    key: K;
    cfg?: qubitConfig;
}): CapabilityProviderForKey<K>[];
export {};
//# sourceMappingURL=capability-provider-runtime.d.ts.map