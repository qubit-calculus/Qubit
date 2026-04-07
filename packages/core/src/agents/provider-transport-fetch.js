import { fetchWithSsrFGuard } from "../infra/net/fetch-guard.js";
import { buildProviderRequestDispatcherPolicy, getModelProviderRequestTransport, resolveProviderRequestPolicyConfig, } from "./provider-request-config.js";
function buildManagedResponse(response, release) {
    if (!response.body) {
        void release();
        return response;
    }
    const source = response.body;
    let reader;
    let released = false;
    const finalize = async () => {
        if (released) {
            return;
        }
        released = true;
        await release().catch(() => undefined);
    };
    const wrappedBody = new ReadableStream({
        start() {
            reader = source.getReader();
        },
        async pull(controller) {
            try {
                const chunk = await reader?.read();
                if (!chunk || chunk.done) {
                    controller.close();
                    await finalize();
                    return;
                }
                controller.enqueue(chunk.value);
            }
            catch (error) {
                controller.error(error);
                await finalize();
            }
        },
        async cancel(reason) {
            try {
                await reader?.cancel(reason);
            }
            finally {
                await finalize();
            }
        },
    });
    return new Response(wrappedBody, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
    });
}
function resolveModelRequestPolicy(model) {
    return resolveProviderRequestPolicyConfig({
        provider: model.provider,
        api: model.api,
        baseUrl: model.baseUrl,
        capability: "llm",
        transport: "stream",
        request: getModelProviderRequestTransport(model),
    });
}
export function buildGuardedModelFetch(model) {
    const requestConfig = resolveModelRequestPolicy(model);
    const dispatcherPolicy = buildProviderRequestDispatcherPolicy(requestConfig);
    return async (input, init) => {
        const request = input instanceof Request ? new Request(input, init) : undefined;
        const url = request?.url ??
            (input instanceof URL
                ? input.toString()
                : typeof input === "string"
                    ? input
                    : (() => {
                        throw new Error("Unsupported fetch input for transport-aware model request");
                    })());
        const requestInit = request &&
            {
                method: request.method,
                headers: request.headers,
                body: request.body ?? undefined,
                redirect: request.redirect,
                signal: request.signal,
                ...(request.body ? { duplex: "half" } : {}),
            };
        const result = await fetchWithSsrFGuard({
            url,
            init: requestInit ?? init,
            dispatcherPolicy,
            ...(requestConfig.allowPrivateNetwork ? { policy: { allowPrivateNetwork: true } } : {}),
        });
        return buildManagedResponse(result.response, result.release);
    };
}
//# sourceMappingURL=provider-transport-fetch.js.map