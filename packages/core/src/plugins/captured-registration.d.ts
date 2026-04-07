import type { qubitConfig } from "../config/config.js";
import type { AnyAgentTool, CliBackendPlugin, ImageGenerationProviderPlugin, MediaUnderstandingProviderPlugin, qubitPluginApi, qubitPluginCliCommandDescriptor, qubitPluginCliRegistrar, ProviderPlugin, RealtimeTranscriptionProviderPlugin, RealtimeVoiceProviderPlugin, SpeechProviderPlugin, VideoGenerationProviderPlugin, WebFetchProviderPlugin, WebSearchProviderPlugin } from "./types.js";
type CapturedPluginCliRegistration = {
    register: qubitPluginCliRegistrar;
    commands: string[];
    descriptors: qubitPluginCliCommandDescriptor[];
};
export type CapturedPluginRegistration = {
    api: qubitPluginApi;
    providers: ProviderPlugin[];
    cliRegistrars: CapturedPluginCliRegistration[];
    cliBackends: CliBackendPlugin[];
    speechProviders: SpeechProviderPlugin[];
    realtimeTranscriptionProviders: RealtimeTranscriptionProviderPlugin[];
    realtimeVoiceProviders: RealtimeVoiceProviderPlugin[];
    mediaUnderstandingProviders: MediaUnderstandingProviderPlugin[];
    imageGenerationProviders: ImageGenerationProviderPlugin[];
    videoGenerationProviders: VideoGenerationProviderPlugin[];
    webFetchProviders: WebFetchProviderPlugin[];
    webSearchProviders: WebSearchProviderPlugin[];
    tools: AnyAgentTool[];
};
export declare function createCapturedPluginRegistration(params?: {
    config?: qubitConfig;
    registrationMode?: qubitPluginApi["registrationMode"];
}): CapturedPluginRegistration;
export declare function capturePluginRegistration(params: {
    register(api: qubitPluginApi): void;
}): CapturedPluginRegistration;
export {};
//# sourceMappingURL=captured-registration.d.ts.map