import { buildMediaUnderstandingRegistry, normalizeMediaProviderId } from "./provider-registry.js";
const MB = 1024 * 1024;
export const DEFAULT_MAX_CHARS = 500;
export const DEFAULT_MAX_CHARS_BY_CAPABILITY = {
    image: DEFAULT_MAX_CHARS,
    audio: undefined,
    video: DEFAULT_MAX_CHARS,
};
export const DEFAULT_MAX_BYTES = {
    image: 10 * MB,
    audio: 20 * MB,
    video: 50 * MB,
};
export const DEFAULT_TIMEOUT_SECONDS = {
    image: 60,
    audio: 60,
    video: 120,
};
export const DEFAULT_PROMPT = {
    image: "Describe the image.",
    audio: "Transcribe the audio.",
    video: "Describe the video.",
};
export const DEFAULT_VIDEO_MAX_BASE64_BYTES = 70 * MB;
export const CLI_OUTPUT_MAX_BUFFER = 5 * MB;
export const DEFAULT_MEDIA_CONCURRENCY = 2;
function providerSupportsCapability(provider, capability) {
    if (!provider) {
        return false;
    }
    if (capability === "audio") {
        return Boolean(provider.transcribeAudio);
    }
    if (capability === "image") {
        return Boolean(provider.describeImage);
    }
    return Boolean(provider.describeVideo);
}
function resolveDefaultRegistry(cfg) {
    return buildMediaUnderstandingRegistry(undefined, cfg ?? {});
}
export function resolveDefaultMediaModel(params) {
    const registry = params.providerRegistry ?? resolveDefaultRegistry(params.cfg);
    const provider = registry.get(normalizeMediaProviderId(params.providerId));
    return provider?.defaultModels?.[params.capability]?.trim() || undefined;
}
export function resolveAutoMediaKeyProviders(params) {
    const registry = params.providerRegistry ?? resolveDefaultRegistry(params.cfg);
    return [...registry.values()]
        .filter((provider) => providerSupportsCapability(provider, params.capability))
        .map((provider) => {
        const priority = provider.autoPriority?.[params.capability];
        return typeof priority === "number" && Number.isFinite(priority)
            ? { provider, priority }
            : null;
    })
        .filter((entry) => entry !== null)
        .toSorted((left, right) => {
        if (left.priority !== right.priority) {
            return left.priority - right.priority;
        }
        return left.provider.id.localeCompare(right.provider.id);
    })
        .map((entry) => normalizeMediaProviderId(entry.provider.id))
        .filter(Boolean);
}
export function providerSupportsNativePdfDocument(params) {
    const registry = params.providerRegistry ?? resolveDefaultRegistry(params.cfg);
    const provider = registry.get(normalizeMediaProviderId(params.providerId));
    return provider?.nativeDocumentInputs?.includes("pdf") ?? false;
}
/**
 * Minimum audio file size in bytes below which transcription is skipped.
 * Files smaller than this threshold are almost certainly empty or corrupt
 * and would cause unhelpful API errors from Whisper/transcription providers.
 */
export const MIN_AUDIO_FILE_BYTES = 1024;
//# sourceMappingURL=defaults.js.map