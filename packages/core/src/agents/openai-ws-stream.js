/**
 * OpenAI WebSocket StreamFn Integration
 *
 * Wraps `OpenAIWebSocketManager` in a `StreamFn` that can be plugged into the
 * pi-embedded-runner agent in place of the default `streamSimple` HTTP function.
 *
 * Key behaviours:
 *  - Per-session `OpenAIWebSocketManager` (keyed by sessionId)
 *  - Tracks `previous_response_id` to send only incremental tool-result inputs
 *  - Falls back to `streamSimple` (HTTP) if the WebSocket connection fails
 *  - Cleanup helpers for releasing sessions after the run completes
 *
 * Complexity budget & risk mitigation:
 *  - **Transport aware**: respects `transport` (`auto` | `websocket` | `sse`)
 *  - **Transparent fallback in `auto` mode**: connect/send failures fall back to
 *    the existing HTTP `streamSimple`; forced `websocket` mode surfaces WS errors
 *  - **Zero shared state**: per-session registry; session cleanup on dispose prevents leaks
 *  - **Full parity**: all generation options (temperature, top_p, max_output_tokens,
 *    tool_choice, reasoning) forwarded identically to the HTTP path
 *
 * @see src/agents/openai-ws-connection.ts for the connection manager
 */
import { randomUUID } from "node:crypto";
import * as piAi from "@mariozechner/pi-ai";
import { resolveProviderTransportTurnStateWithPlugin, resolveProviderWebSocketSessionPolicyWithPlugin, } from "../plugins/provider-runtime.js";
import { getOpenAIWebSocketErrorDetails, OpenAIWebSocketManager, } from "./openai-ws-connection.js";
import { buildAssistantMessageFromResponse, convertMessagesToInputItems, convertTools, planTurnInput, } from "./openai-ws-message-conversion.js";
import { buildOpenAIWebSocketResponseCreatePayload } from "./openai-ws-request.js";
import { log } from "./pi-embedded-runner/logger.js";
import { normalizeProviderId } from "./provider-id.js";
import { createBoundaryAwareStreamFnForModel } from "./provider-transport-stream.js";
import { buildAssistantMessageWithZeroUsage, buildStreamErrorAssistantMessage, } from "./stream-message-shared.js";
import { stripSystemPromptCacheBoundary } from "./system-prompt-cache-boundary.js";
import { mergeTransportMetadata } from "./transport-stream-shared.js";
/** Module-level registry: sessionId → WsSession */
const wsRegistry = new Map();
const defaultOpenAIWsStreamDeps = {
    createManager: (options) => new OpenAIWebSocketManager(options),
    createHttpFallbackStreamFn: (model) => createBoundaryAwareStreamFnForModel(model),
    streamSimple: (...args) => piAi.streamSimple(...args),
};
let openAIWsStreamDeps = defaultOpenAIWsStreamDeps;
class LocalAssistantMessageEventStream {
    queue = [];
    waiting = [];
    done = false;
    finalResultPromise;
    resolveFinalResult;
    constructor() {
        this.finalResultPromise = new Promise((resolve) => {
            this.resolveFinalResult = resolve;
        });
    }
    push(event) {
        if (this.done) {
            return;
        }
        if (event.type === "done") {
            this.done = true;
            this.resolveFinalResult(event.message);
        }
        else if (event.type === "error") {
            this.done = true;
            this.resolveFinalResult(event.error);
        }
        const waiter = this.waiting.shift();
        if (waiter) {
            waiter({ value: event, done: false });
            return;
        }
        this.queue.push(event);
    }
    end(result) {
        this.done = true;
        if (result) {
            this.resolveFinalResult(result);
        }
        while (this.waiting.length > 0) {
            const waiter = this.waiting.shift();
            waiter?.({ value: undefined, done: true });
        }
    }
    async *[Symbol.asyncIterator]() {
        while (true) {
            if (this.queue.length > 0) {
                yield this.queue.shift();
                continue;
            }
            if (this.done) {
                return;
            }
            const result = await new Promise((resolve) => {
                this.waiting.push(resolve);
            });
            if (result.done) {
                return;
            }
            yield result.value;
        }
    }
    result() {
        return this.finalResultPromise;
    }
}
function createEventStream() {
    return typeof piAi.createAssistantMessageEventStream === "function"
        ? piAi.createAssistantMessageEventStream()
        : new LocalAssistantMessageEventStream();
}
// ─────────────────────────────────────────────────────────────────────────────
// Public registry helpers
// ─────────────────────────────────────────────────────────────────────────────
/**
 * Release and close the WebSocket session for the given sessionId.
 * Call this after the agent run completes to free the connection.
 */
export function releaseWsSession(sessionId) {
    const session = wsRegistry.get(sessionId);
    if (session) {
        try {
            session.manager.close();
        }
        catch {
            // Ignore close errors — connection may already be gone.
        }
        wsRegistry.delete(sessionId);
    }
}
/**
 * Returns true if a live WebSocket session exists for the given sessionId.
 */
export function hasWsSession(sessionId) {
    const s = wsRegistry.get(sessionId);
    return !!(s && !s.broken && s.manager.isConnected());
}
export { buildAssistantMessageFromResponse, convertMessagesToInputItems, convertTools, planTurnInput, } from "./openai-ws-message-conversion.js";
const WARM_UP_TIMEOUT_MS = 8_000;
const MAX_AUTO_WS_RUNTIME_RETRIES = 1;
const DEFAULT_WS_DEGRADE_COOLDOWN_MS = 60_000;
let wsDegradeCooldownMsOverride;
class OpenAIWebSocketRuntimeError extends Error {
    kind;
    retryable;
    closeCode;
    closeReason;
    constructor(message, params) {
        super(message);
        this.name = "OpenAIWebSocketRuntimeError";
        this.kind = params.kind;
        this.retryable = params.retryable;
        this.closeCode = params.closeCode;
        this.closeReason = params.closeReason;
    }
}
function resolveWsTransport(options) {
    const transport = options?.transport;
    return transport === "sse" || transport === "websocket" || transport === "auto"
        ? transport
        : "auto";
}
function resolveWsWarmup(options) {
    const warmup = options?.openaiWsWarmup;
    return warmup === true;
}
function resetWsSession(params) {
    try {
        params.session.manager.close();
    }
    catch {
        /* ignore */
    }
    params.session.manager = params.createManager();
    params.session.everConnected = false;
    params.session.warmUpAttempted = false;
    params.session.broken = false;
    if (!params.preserveDegradeUntil) {
        params.session.degradedUntil = null;
    }
}
function markWsSessionDegraded(session) {
    session.degradedUntil = Date.now() + session.degradeCooldownMs;
}
function isWsSessionDegraded(session) {
    if (!session.degradedUntil) {
        return false;
    }
    if (session.degradedUntil <= Date.now()) {
        session.degradedUntil = null;
        return false;
    }
    return true;
}
function createWsManager(managerOptions, sessionHeaders) {
    return openAIWsStreamDeps.createManager({
        ...managerOptions,
        ...(sessionHeaders
            ? {
                headers: {
                    ...managerOptions?.headers,
                    ...sessionHeaders,
                },
            }
            : {}),
    });
}
const AZURE_OPENAI_PROVIDER_IDS = new Set(["azure-openai", "azure-openai-responses"]);
const OPENAI_CODEX_PROVIDER_ID = "openai-codex";
function isOpenAIApiBaseUrl(baseUrl) {
    const trimmed = baseUrl?.trim();
    if (!trimmed) {
        return false;
    }
    try {
        const url = new URL(trimmed);
        return (url.protocol === "https:" &&
            url.hostname.toLowerCase() === "api.openai.com" &&
            /^\/v1\/?$/u.test(url.pathname));
    }
    catch {
        return false;
    }
}
function isOpenAICodexBaseUrl(baseUrl) {
    const trimmed = baseUrl?.trim();
    if (!trimmed) {
        return false;
    }
    return /^https?:\/\/chatgpt\.com\/backend-api\/?$/iu.test(trimmed);
}
function isAzureOpenAIBaseUrl(baseUrl) {
    const trimmed = baseUrl?.trim();
    if (!trimmed) {
        return false;
    }
    try {
        return new URL(trimmed).hostname.toLowerCase().endsWith(".openai.azure.com");
    }
    catch {
        return false;
    }
}
function normalizeTransportIdentityValue(value, maxLength = 160) {
    const trimmed = value.trim().replace(/[\r\n]+/gu, " ");
    return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed;
}
function usesNativeOpenAIRoute(provider, baseUrl) {
    const normalizedProvider = normalizeProviderId(provider);
    if (!normalizedProvider) {
        return false;
    }
    if (normalizedProvider === "openai") {
        return !baseUrl || isOpenAIApiBaseUrl(baseUrl);
    }
    if (AZURE_OPENAI_PROVIDER_IDS.has(normalizedProvider)) {
        return !baseUrl || isAzureOpenAIBaseUrl(baseUrl);
    }
    if (normalizedProvider === OPENAI_CODEX_PROVIDER_ID) {
        return !baseUrl || isOpenAIApiBaseUrl(baseUrl) || isOpenAICodexBaseUrl(baseUrl);
    }
    return false;
}
function resolveNativeOpenAISessionHeaders(params) {
    if (!params.sessionId || !usesNativeOpenAIRoute(params.provider, params.baseUrl)) {
        return undefined;
    }
    const sessionId = normalizeTransportIdentityValue(params.sessionId);
    if (!sessionId) {
        return undefined;
    }
    return {
        "x-client-request-id": sessionId,
        "x-qubit-session-id": sessionId,
    };
}
function resolveNativeOpenAITransportTurnState(params) {
    const sessionHeaders = resolveNativeOpenAISessionHeaders({
        provider: params.provider,
        baseUrl: params.baseUrl,
        sessionId: params.sessionId,
    });
    if (!sessionHeaders) {
        return undefined;
    }
    const turnId = normalizeTransportIdentityValue(params.turnId);
    const attempt = String(Math.max(1, params.attempt));
    return {
        headers: {
            ...sessionHeaders,
            "x-qubit-turn-id": turnId,
            "x-qubit-turn-attempt": attempt,
        },
        metadata: {
            qubit_session_id: sessionHeaders["x-qubit-session-id"] ?? "",
            qubit_turn_id: turnId,
            qubit_turn_attempt: attempt,
            qubit_transport: params.transport,
        },
    };
}
function resolveProviderTransportTurnState(model, params) {
    if (usesNativeOpenAIRoute(model.provider, model.baseUrl)) {
        return resolveNativeOpenAITransportTurnState({
            provider: model.provider,
            baseUrl: model.baseUrl,
            sessionId: params.sessionId,
            turnId: params.turnId,
            attempt: params.attempt,
            transport: params.transport,
        });
    }
    return (resolveProviderTransportTurnStateWithPlugin({
        provider: model.provider,
        context: {
            provider: model.provider,
            modelId: model.id,
            model: model,
            sessionId: params.sessionId,
            turnId: params.turnId,
            attempt: params.attempt,
            transport: params.transport,
        },
    }) ?? undefined);
}
function resolveWebSocketSessionPolicy(model, sessionId) {
    if (usesNativeOpenAIRoute(model.provider, model.baseUrl)) {
        return {
            headers: resolveNativeOpenAISessionHeaders({
                provider: model.provider,
                baseUrl: model.baseUrl,
                sessionId,
            }),
            degradeCooldownMs: Math.max(0, wsDegradeCooldownMsOverride ?? DEFAULT_WS_DEGRADE_COOLDOWN_MS),
        };
    }
    const policy = resolveProviderWebSocketSessionPolicyWithPlugin({
        provider: model.provider,
        context: {
            provider: model.provider,
            modelId: model.id,
            model: model,
            sessionId,
        },
    });
    return {
        headers: policy?.headers,
        degradeCooldownMs: Math.max(0, wsDegradeCooldownMsOverride ?? policy?.degradeCooldownMs ?? DEFAULT_WS_DEGRADE_COOLDOWN_MS),
    };
}
function formatOpenAIWebSocketError(event) {
    const details = getOpenAIWebSocketErrorDetails(event);
    const code = details.code ?? "unknown";
    const message = details.message ?? "Unknown error";
    const extras = [
        typeof details.status === "number" ? `status=${details.status}` : null,
        details.type ? `type=${details.type}` : null,
        details.param ? `param=${details.param}` : null,
    ].filter(Boolean);
    return extras.length > 0
        ? `${message} (code=${code}; ${extras.join(", ")})`
        : `${message} (code=${code})`;
}
function formatOpenAIWebSocketResponseFailure(response) {
    if (response.error) {
        return `${response.error.code || "unknown"}: ${response.error.message || "no message"}`;
    }
    if (response.incomplete_details?.reason) {
        return `incomplete: ${response.incomplete_details.reason}`;
    }
    return "Unknown error (no error details in response)";
}
function normalizeWsRunError(err) {
    if (err instanceof OpenAIWebSocketRuntimeError) {
        return err;
    }
    return new OpenAIWebSocketRuntimeError(err instanceof Error ? err.message : String(err), {
        kind: "server",
        retryable: false,
    });
}
function buildRetryableSendError(err) {
    return new OpenAIWebSocketRuntimeError(err instanceof Error ? err.message : `WebSocket send failed: ${String(err)}`, {
        kind: "send",
        retryable: true,
    });
}
async function runWarmUp(params) {
    if (params.signal?.aborted) {
        throw new Error("aborted");
    }
    await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            cleanup();
            reject(new Error(`warm-up timed out after ${WARM_UP_TIMEOUT_MS}ms`));
        }, WARM_UP_TIMEOUT_MS);
        const abortHandler = () => {
            cleanup();
            reject(new Error("aborted"));
        };
        const closeHandler = (code, reason) => {
            cleanup();
            reject(new Error(`warm-up closed (code=${code}, reason=${reason || "unknown"})`));
        };
        const unsubscribe = params.manager.onMessage((event) => {
            if (event.type === "response.completed") {
                cleanup();
                resolve();
            }
            else if (event.type === "response.failed") {
                cleanup();
                reject(new Error(`warm-up failed: ${formatOpenAIWebSocketResponseFailure(event.response)}`));
            }
            else if (event.type === "error") {
                cleanup();
                reject(new Error(`warm-up error: ${formatOpenAIWebSocketError(event)}`));
            }
        });
        const cleanup = () => {
            clearTimeout(timeout);
            params.signal?.removeEventListener("abort", abortHandler);
            params.manager.off("close", closeHandler);
            unsubscribe();
        };
        params.signal?.addEventListener("abort", abortHandler, { once: true });
        params.manager.on("close", closeHandler);
        params.manager.warmUp({
            model: params.modelId,
            tools: params.tools.length > 0 ? params.tools : undefined,
            instructions: params.instructions,
            ...(params.metadata ? { metadata: params.metadata } : {}),
        });
    });
}
/**
 * Creates a `StreamFn` backed by a persistent WebSocket connection to the
 * OpenAI Responses API.  The first call for a given `sessionId` opens the
 * connection; subsequent calls reuse it, sending only incremental tool-result
 * inputs with `previous_response_id`.
 *
 * If the WebSocket connection is unavailable, the function falls back to the
 * standard `streamSimple` HTTP path and logs a warning.
 *
 * @param apiKey     OpenAI API key
 * @param sessionId  Agent session ID (used as the registry key)
 * @param opts       Optional manager + abort signal overrides
 */
export function createOpenAIWebSocketStreamFn(apiKey, sessionId, opts = {}) {
    return (model, context, options) => {
        const eventStream = createEventStream();
        const run = async () => {
            const transport = resolveWsTransport(options);
            if (transport === "sse") {
                return fallbackToHttp(model, context, options, apiKey, eventStream, opts.signal);
            }
            const signal = opts.signal ?? options?.signal;
            let emittedStart = false;
            let runtimeRetries = 0;
            const turnId = randomUUID();
            let turnAttempt = 0;
            const wsSessionPolicy = resolveWebSocketSessionPolicy(model, sessionId);
            const sessionHeaders = wsSessionPolicy.headers;
            while (true) {
                let session = wsRegistry.get(sessionId);
                if (!session) {
                    const manager = createWsManager(opts.managerOptions, sessionHeaders);
                    session = {
                        manager,
                        lastContextLength: 0,
                        everConnected: false,
                        warmUpAttempted: false,
                        broken: false,
                        degradedUntil: null,
                        degradeCooldownMs: wsSessionPolicy.degradeCooldownMs,
                    };
                    wsRegistry.set(sessionId, session);
                }
                if (transport !== "websocket" && isWsSessionDegraded(session)) {
                    log.debug(`[ws-stream] session=${sessionId} in websocket cool-down; using HTTP fallback until ${new Date(session.degradedUntil).toISOString()}`);
                    return fallbackToHttp(model, context, options, apiKey, eventStream, opts.signal, {
                        suppressStart: emittedStart,
                        turnState: resolveProviderTransportTurnState(model, {
                            sessionId,
                            turnId,
                            attempt: Math.max(1, turnAttempt),
                            transport: "stream",
                        }),
                    });
                }
                if (!session.manager.isConnected() && !session.broken) {
                    try {
                        await session.manager.connect(apiKey);
                        session.everConnected = true;
                        session.degradedUntil = null;
                        log.debug(`[ws-stream] connected for session=${sessionId}`);
                    }
                    catch (connErr) {
                        markWsSessionDegraded(session);
                        resetWsSession({
                            session,
                            createManager: () => createWsManager(opts.managerOptions, sessionHeaders),
                            preserveDegradeUntil: true,
                        });
                        if (transport === "websocket") {
                            throw connErr instanceof Error ? connErr : new Error(String(connErr));
                        }
                        log.warn(`[ws-stream] WebSocket connect failed for session=${sessionId}; falling back to HTTP. error=${String(connErr)}`);
                        return fallbackToHttp(model, context, options, apiKey, eventStream, opts.signal, {
                            suppressStart: emittedStart,
                            turnState: resolveProviderTransportTurnState(model, {
                                sessionId,
                                turnId,
                                attempt: Math.max(1, turnAttempt),
                                transport: "stream",
                            }),
                        });
                    }
                }
                if (session.broken || !session.manager.isConnected()) {
                    if (transport === "websocket") {
                        throw new Error("WebSocket session disconnected");
                    }
                    log.warn(`[ws-stream] session=${sessionId} broken/disconnected; falling back to HTTP`);
                    markWsSessionDegraded(session);
                    resetWsSession({
                        session,
                        createManager: () => createWsManager(opts.managerOptions, sessionHeaders),
                        preserveDegradeUntil: true,
                    });
                    return fallbackToHttp(model, context, options, apiKey, eventStream, opts.signal, {
                        suppressStart: emittedStart,
                        turnState: resolveProviderTransportTurnState(model, {
                            sessionId,
                            turnId,
                            attempt: Math.max(1, turnAttempt),
                            transport: "stream",
                        }),
                    });
                }
                if (resolveWsWarmup(options) && !session.warmUpAttempted) {
                    session.warmUpAttempted = true;
                    let warmupFailed = false;
                    try {
                        await runWarmUp({
                            manager: session.manager,
                            modelId: model.id,
                            tools: convertTools(context.tools),
                            instructions: context.systemPrompt
                                ? stripSystemPromptCacheBoundary(context.systemPrompt)
                                : undefined,
                            metadata: resolveProviderTransportTurnState(model, {
                                sessionId,
                                turnId,
                                attempt: Math.max(1, turnAttempt),
                                transport: "websocket",
                            })?.metadata,
                            signal,
                        });
                        log.debug(`[ws-stream] warm-up completed for session=${sessionId}`);
                    }
                    catch (warmErr) {
                        if (signal?.aborted) {
                            throw warmErr instanceof Error ? warmErr : new Error(String(warmErr));
                        }
                        warmupFailed = true;
                        log.warn(`[ws-stream] warm-up failed for session=${sessionId}; continuing without warm-up. error=${String(warmErr)}`);
                    }
                    if (warmupFailed && !session.manager.isConnected()) {
                        try {
                            session.manager.close();
                        }
                        catch {
                            /* ignore */
                        }
                        try {
                            session.manager = createWsManager(opts.managerOptions, sessionHeaders);
                            await session.manager.connect(apiKey);
                            session.everConnected = true;
                            session.degradedUntil = null;
                            log.debug(`[ws-stream] reconnected after warm-up failure for session=${sessionId}`);
                        }
                        catch (reconnectErr) {
                            markWsSessionDegraded(session);
                            resetWsSession({
                                session,
                                createManager: () => createWsManager(opts.managerOptions, sessionHeaders),
                                preserveDegradeUntil: true,
                            });
                            if (transport === "websocket") {
                                throw reconnectErr instanceof Error
                                    ? reconnectErr
                                    : new Error(String(reconnectErr));
                            }
                            log.warn(`[ws-stream] reconnect after warm-up failed for session=${sessionId}; falling back to HTTP. error=${String(reconnectErr)}`);
                            return fallbackToHttp(model, context, options, apiKey, eventStream, opts.signal, {
                                suppressStart: emittedStart,
                                turnState: resolveProviderTransportTurnState(model, {
                                    sessionId,
                                    turnId,
                                    attempt: Math.max(1, turnAttempt),
                                    transport: "stream",
                                }),
                            });
                        }
                    }
                }
                const turnInput = planTurnInput({
                    context,
                    model,
                    previousResponseId: session.manager.previousResponseId,
                    lastContextLength: session.lastContextLength,
                });
                if (turnInput.mode === "incremental_tool_results") {
                    log.debug(`[ws-stream] session=${sessionId}: incremental send (${turnInput.inputItems.length} tool results) previous_response_id=${turnInput.previousResponseId}`);
                }
                else if (turnInput.mode === "full_context_restart") {
                    log.debug(`[ws-stream] session=${sessionId}: no new tool results found; sending full context without previous_response_id`);
                }
                else {
                    log.debug(`[ws-stream] session=${sessionId}: full context send (${turnInput.inputItems.length} items)`);
                }
                turnAttempt++;
                const turnState = resolveProviderTransportTurnState(model, {
                    sessionId,
                    turnId,
                    attempt: turnAttempt,
                    transport: "websocket",
                });
                let payload = buildOpenAIWebSocketResponseCreatePayload({
                    model,
                    context,
                    options: options,
                    turnInput,
                    tools: convertTools(context.tools),
                    metadata: turnState?.metadata,
                });
                const nextPayload = await options?.onPayload?.(payload, model);
                payload = mergeTransportMetadata((nextPayload ?? payload), turnState?.metadata);
                const requestPayload = payload;
                try {
                    session.manager.send(requestPayload);
                }
                catch (sendErr) {
                    const normalizedErr = buildRetryableSendError(sendErr);
                    if (transport !== "websocket" &&
                        !signal?.aborted &&
                        runtimeRetries < MAX_AUTO_WS_RUNTIME_RETRIES) {
                        runtimeRetries++;
                        log.warn(`[ws-stream] retrying websocket turn after send failure for session=${sessionId} (${runtimeRetries}/${MAX_AUTO_WS_RUNTIME_RETRIES}). error=${normalizedErr.message}`);
                        resetWsSession({
                            session,
                            createManager: () => createWsManager(opts.managerOptions, sessionHeaders),
                        });
                        continue;
                    }
                    if (transport !== "websocket") {
                        log.warn(`[ws-stream] send failed for session=${sessionId}; falling back to HTTP. error=${normalizedErr.message}`);
                        markWsSessionDegraded(session);
                        resetWsSession({
                            session,
                            createManager: () => createWsManager(opts.managerOptions, sessionHeaders),
                            preserveDegradeUntil: true,
                        });
                        return fallbackToHttp(model, context, options, apiKey, eventStream, opts.signal, {
                            suppressStart: emittedStart,
                            turnState: resolveProviderTransportTurnState(model, {
                                sessionId,
                                turnId,
                                attempt: turnAttempt,
                                transport: "stream",
                            }),
                        });
                    }
                    throw normalizedErr;
                }
                if (!emittedStart) {
                    eventStream.push({
                        type: "start",
                        partial: buildAssistantMessageWithZeroUsage({
                            model,
                            content: [],
                            stopReason: "stop",
                        }),
                    });
                    emittedStart = true;
                }
                const capturedContextLength = context.messages.length;
                let sawWsOutput = false;
                try {
                    await new Promise((resolve, reject) => {
                        const abortHandler = () => {
                            cleanup();
                            reject(new Error("aborted"));
                        };
                        if (signal?.aborted) {
                            reject(new Error("aborted"));
                            return;
                        }
                        signal?.addEventListener("abort", abortHandler, { once: true });
                        const closeHandler = (code, reason) => {
                            cleanup();
                            const closeInfo = session.manager.lastCloseInfo;
                            reject(new OpenAIWebSocketRuntimeError(`WebSocket closed mid-request (code=${code}, reason=${reason || "unknown"})`, {
                                kind: "disconnect",
                                retryable: closeInfo?.retryable ?? true,
                                closeCode: closeInfo?.code ?? code,
                                closeReason: closeInfo?.reason ?? reason,
                            }));
                        };
                        session.manager.on("close", closeHandler);
                        const cleanup = () => {
                            signal?.removeEventListener("abort", abortHandler);
                            session.manager.off("close", closeHandler);
                            unsubscribe();
                        };
                        const unsubscribe = session.manager.onMessage((event) => {
                            if (event.type === "response.output_item.added" ||
                                event.type === "response.output_item.done" ||
                                event.type === "response.content_part.added" ||
                                event.type === "response.content_part.done" ||
                                event.type === "response.output_text.delta" ||
                                event.type === "response.output_text.done" ||
                                event.type === "response.function_call_arguments.delta" ||
                                event.type === "response.function_call_arguments.done") {
                                sawWsOutput = true;
                            }
                            if (event.type === "response.completed") {
                                cleanup();
                                session.lastContextLength = capturedContextLength;
                                const assistantMsg = buildAssistantMessageFromResponse(event.response, {
                                    api: model.api,
                                    provider: model.provider,
                                    id: model.id,
                                });
                                const reason = assistantMsg.stopReason === "toolUse" ? "toolUse" : "stop";
                                eventStream.push({ type: "done", reason, message: assistantMsg });
                                resolve();
                            }
                            else if (event.type === "response.failed") {
                                cleanup();
                                reject(new OpenAIWebSocketRuntimeError(`OpenAI WebSocket response failed: ${formatOpenAIWebSocketResponseFailure(event.response)}`, {
                                    kind: "server",
                                    retryable: false,
                                }));
                            }
                            else if (event.type === "error") {
                                cleanup();
                                reject(new OpenAIWebSocketRuntimeError(`OpenAI WebSocket error: ${formatOpenAIWebSocketError(event)}`, {
                                    kind: "server",
                                    retryable: false,
                                }));
                            }
                            else if (event.type === "response.output_text.delta") {
                                const partialMsg = buildAssistantMessageWithZeroUsage({
                                    model,
                                    content: [{ type: "text", text: event.delta }],
                                    stopReason: "stop",
                                });
                                eventStream.push({
                                    type: "text_delta",
                                    contentIndex: 0,
                                    delta: event.delta,
                                    partial: partialMsg,
                                });
                            }
                        });
                    });
                    return;
                }
                catch (wsRunErr) {
                    const normalizedErr = normalizeWsRunError(wsRunErr);
                    if (transport !== "websocket" &&
                        !signal?.aborted &&
                        normalizedErr.retryable &&
                        !sawWsOutput &&
                        runtimeRetries < MAX_AUTO_WS_RUNTIME_RETRIES) {
                        runtimeRetries++;
                        log.warn(`[ws-stream] retrying websocket turn after retryable runtime failure for session=${sessionId} (${runtimeRetries}/${MAX_AUTO_WS_RUNTIME_RETRIES}). error=${normalizedErr.message}`);
                        resetWsSession({
                            session,
                            createManager: () => createWsManager(opts.managerOptions, sessionHeaders),
                        });
                        continue;
                    }
                    if (transport !== "websocket" && !signal?.aborted && !sawWsOutput) {
                        log.warn(`[ws-stream] session=${sessionId} runtime failure before output; falling back to HTTP. error=${normalizedErr.message}`);
                        markWsSessionDegraded(session);
                        resetWsSession({
                            session,
                            createManager: () => createWsManager(opts.managerOptions, sessionHeaders),
                            preserveDegradeUntil: true,
                        });
                        return fallbackToHttp(model, context, options, apiKey, eventStream, opts.signal, {
                            suppressStart: true,
                            turnState: resolveProviderTransportTurnState(model, {
                                sessionId,
                                turnId,
                                attempt: turnAttempt,
                                transport: "stream",
                            }),
                        });
                    }
                    throw normalizedErr;
                }
            }
        };
        queueMicrotask(() => run().catch((err) => {
            const errorMessage = err instanceof Error ? err.message : String(err);
            log.warn(`[ws-stream] session=${sessionId} run error: ${errorMessage}`);
            eventStream.push({
                type: "error",
                reason: "error",
                error: buildStreamErrorAssistantMessage({
                    model,
                    errorMessage,
                }),
            });
            eventStream.end();
        }));
        return eventStream;
    };
}
/**
 * Fall back to HTTP and pipe events into the existing stream.
 * This is called when the WebSocket is broken or unavailable.
 */
async function fallbackToHttp(model, context, streamOptions, apiKey, eventStream, signal, fallbackOptions) {
    const baseOnPayload = streamOptions?.onPayload;
    const mergedOptions = {
        ...streamOptions,
        apiKey,
        ...(fallbackOptions?.turnState?.headers
            ? {
                headers: {
                    ...streamOptions?.headers,
                    ...fallbackOptions.turnState.headers,
                },
            }
            : {}),
        ...(fallbackOptions?.turnState?.metadata
            ? {
                onPayload: async (payload, payloadModel) => {
                    const nextPayload = await baseOnPayload?.(payload, payloadModel);
                    const resolvedPayload = (nextPayload ?? payload);
                    return mergeTransportMetadata(resolvedPayload, fallbackOptions.turnState?.metadata);
                },
            }
            : {}),
        ...(signal ? { signal } : {}),
    };
    const httpStreamFn = openAIWsStreamDeps.createHttpFallbackStreamFn(model) ??
        openAIWsStreamDeps.streamSimple;
    const httpStream = await httpStreamFn(model, context, mergedOptions);
    for await (const event of httpStream) {
        if (fallbackOptions?.suppressStart && event.type === "start") {
            continue;
        }
        eventStream.push(event);
    }
}
export const __testing = {
    setDepsForTest(overrides) {
        openAIWsStreamDeps = overrides
            ? {
                ...defaultOpenAIWsStreamDeps,
                ...overrides,
            }
            : defaultOpenAIWsStreamDeps;
    },
    setWsDegradeCooldownMsForTest(nextMs) {
        wsDegradeCooldownMsOverride = nextMs;
    },
};
//# sourceMappingURL=openai-ws-stream.js.map