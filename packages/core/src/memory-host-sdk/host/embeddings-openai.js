import { OPENAI_DEFAULT_EMBEDDING_MODEL } from "../../plugins/provider-model-defaults.js";
import { normalizeEmbeddingModelWithPrefixes } from "./embeddings-model-normalize.js";
import { createRemoteEmbeddingProvider, resolveRemoteEmbeddingClient, } from "./embeddings-remote-provider.js";
const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
export const DEFAULT_OPENAI_EMBEDDING_MODEL = OPENAI_DEFAULT_EMBEDDING_MODEL;
const OPENAI_MAX_INPUT_TOKENS = {
    "text-embedding-3-small": 8192,
    "text-embedding-3-large": 8192,
    "text-embedding-ada-002": 8191,
};
export function normalizeOpenAiModel(model) {
    return normalizeEmbeddingModelWithPrefixes({
        model,
        defaultModel: DEFAULT_OPENAI_EMBEDDING_MODEL,
        prefixes: ["openai/"],
    });
}
export async function createOpenAiEmbeddingProvider(options) {
    const client = await resolveOpenAiEmbeddingClient(options);
    return {
        provider: createRemoteEmbeddingProvider({
            id: "openai",
            client,
            errorPrefix: "openai embeddings failed",
            maxInputTokens: OPENAI_MAX_INPUT_TOKENS[client.model],
        }),
        client,
    };
}
export async function resolveOpenAiEmbeddingClient(options) {
    return await resolveRemoteEmbeddingClient({
        provider: "openai",
        options,
        defaultBaseUrl: DEFAULT_OPENAI_BASE_URL,
        normalizeModel: normalizeOpenAiModel,
    });
}
//# sourceMappingURL=embeddings-openai.js.map