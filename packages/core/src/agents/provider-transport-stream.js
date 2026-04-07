import { createAnthropicMessagesTransportStreamFn } from "./anthropic-transport-stream.js";
import { createGoogleGenerativeAiTransportStreamFn } from "./google-transport-stream.js";
import { createAzureOpenAIResponsesTransportStreamFn, createOpenAICompletionsTransportStreamFn, createOpenAIResponsesTransportStreamFn, } from "./openai-transport-stream.js";
import { getModelProviderRequestTransport } from "./provider-request-config.js";
const SUPPORTED_TRANSPORT_APIS = new Set([
    "openai-responses",
    "openai-codex-responses",
    "openai-completions",
    "azure-openai-responses",
    "anthropic-messages",
    "google-generative-ai",
]);
const SIMPLE_TRANSPORT_API_ALIAS = {
    "openai-responses": "qubit-openai-responses-transport",
    "openai-codex-responses": "qubit-openai-responses-transport",
    "openai-completions": "qubit-openai-completions-transport",
    "azure-openai-responses": "qubit-azure-openai-responses-transport",
    "anthropic-messages": "qubit-anthropic-messages-transport",
    "google-generative-ai": "qubit-google-generative-ai-transport",
};
function createSupportedTransportStreamFn(api) {
    switch (api) {
        case "openai-responses":
        case "openai-codex-responses":
            return createOpenAIResponsesTransportStreamFn();
        case "openai-completions":
            return createOpenAICompletionsTransportStreamFn();
        case "azure-openai-responses":
            return createAzureOpenAIResponsesTransportStreamFn();
        case "anthropic-messages":
            return createAnthropicMessagesTransportStreamFn();
        case "google-generative-ai":
            return createGoogleGenerativeAiTransportStreamFn();
        default:
            return undefined;
    }
}
function hasTransportOverrides(model) {
    const request = getModelProviderRequestTransport(model);
    return Boolean(request?.proxy || request?.tls);
}
export function isTransportAwareApiSupported(api) {
    return SUPPORTED_TRANSPORT_APIS.has(api);
}
export function resolveTransportAwareSimpleApi(api) {
    return SIMPLE_TRANSPORT_API_ALIAS[api];
}
export function createTransportAwareStreamFnForModel(model) {
    if (!hasTransportOverrides(model)) {
        return undefined;
    }
    if (!isTransportAwareApiSupported(model.api)) {
        throw new Error(`Model-provider request.proxy/request.tls is not yet supported for api "${model.api}"`);
    }
    return createSupportedTransportStreamFn(model.api);
}
export function createBoundaryAwareStreamFnForModel(model) {
    if (!isTransportAwareApiSupported(model.api)) {
        return undefined;
    }
    return createSupportedTransportStreamFn(model.api);
}
export function prepareTransportAwareSimpleModel(model) {
    const streamFn = createTransportAwareStreamFnForModel(model);
    const alias = resolveTransportAwareSimpleApi(model.api);
    if (!streamFn || !alias) {
        return model;
    }
    return {
        ...model,
        api: alias,
    };
}
export function buildTransportAwareSimpleStreamFn(model) {
    return createTransportAwareStreamFnForModel(model);
}
//# sourceMappingURL=provider-transport-stream.js.map