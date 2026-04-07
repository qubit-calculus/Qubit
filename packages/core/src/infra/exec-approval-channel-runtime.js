import { createOperatorApprovalsGatewayClient } from "../gateway/operator-approvals-client.js";
import { createSubsystemLogger } from "../logging/subsystem.js";
export function createExecApprovalChannelRuntime(adapter) {
    const log = createSubsystemLogger(adapter.label);
    const nowMs = adapter.nowMs ?? Date.now;
    const eventKinds = new Set(adapter.eventKinds ?? ["exec"]);
    const pending = new Map();
    let gatewayClient = null;
    let started = false;
    let shouldRun = false;
    let startPromise = null;
    const spawn = (label, promise) => {
        void promise.catch((err) => {
            const message = err instanceof Error ? err.message : String(err);
            log.error(`${label}: ${message}`);
        });
    };
    const clearPendingEntry = (approvalId) => {
        const entry = pending.get(approvalId);
        if (!entry) {
            return null;
        }
        pending.delete(approvalId);
        if (entry.timeoutId) {
            clearTimeout(entry.timeoutId);
        }
        return entry;
    };
    const handleExpired = async (approvalId) => {
        const entry = clearPendingEntry(approvalId);
        if (!entry) {
            return;
        }
        log.debug(`expired ${approvalId}`);
        await adapter.finalizeExpired?.({
            request: entry.request,
            entries: entry.entries,
        });
    };
    const handleRequested = async (request) => {
        if (!adapter.shouldHandle(request)) {
            return;
        }
        log.debug(`received request ${request.id}`);
        const existing = pending.get(request.id);
        if (existing?.timeoutId) {
            clearTimeout(existing.timeoutId);
        }
        const entry = {
            request,
            entries: [],
            timeoutId: null,
            delivering: true,
            pendingResolution: null,
        };
        pending.set(request.id, entry);
        let entries;
        try {
            entries = await adapter.deliverRequested(request);
        }
        catch (err) {
            if (pending.get(request.id) === entry) {
                clearPendingEntry(request.id);
            }
            throw err;
        }
        const current = pending.get(request.id);
        if (current !== entry) {
            return;
        }
        if (!entries.length) {
            pending.delete(request.id);
            return;
        }
        entry.entries = entries;
        entry.delivering = false;
        if (entry.pendingResolution) {
            pending.delete(request.id);
            log.debug(`resolved ${entry.pendingResolution.id} with ${entry.pendingResolution.decision}`);
            await adapter.finalizeResolved({
                request: entry.request,
                resolved: entry.pendingResolution,
                entries: entry.entries,
            });
            return;
        }
        const timeoutMs = Math.max(0, request.expiresAtMs - nowMs());
        const timeoutId = setTimeout(() => {
            spawn("error handling approval expiration", handleExpired(request.id));
        }, timeoutMs);
        timeoutId.unref?.();
        entry.timeoutId = timeoutId;
    };
    const handleResolved = async (resolved) => {
        const entry = pending.get(resolved.id);
        if (!entry) {
            return;
        }
        if (entry.delivering) {
            entry.pendingResolution = resolved;
            return;
        }
        const finalizedEntry = clearPendingEntry(resolved.id);
        if (!finalizedEntry) {
            return;
        }
        log.debug(`resolved ${resolved.id} with ${resolved.decision}`);
        await adapter.finalizeResolved({
            request: finalizedEntry.request,
            resolved,
            entries: finalizedEntry.entries,
        });
    };
    const handleGatewayEvent = (evt) => {
        if (evt.event === "exec.approval.requested" && eventKinds.has("exec")) {
            spawn("error handling approval request", handleRequested(evt.payload));
            return;
        }
        if (evt.event === "plugin.approval.requested" && eventKinds.has("plugin")) {
            spawn("error handling approval request", handleRequested(evt.payload));
            return;
        }
        if (evt.event === "exec.approval.resolved" && eventKinds.has("exec")) {
            spawn("error handling approval resolved", handleResolved(evt.payload));
            return;
        }
        if (evt.event === "plugin.approval.resolved" && eventKinds.has("plugin")) {
            spawn("error handling approval resolved", handleResolved(evt.payload));
        }
    };
    return {
        async start() {
            if (started) {
                return;
            }
            if (startPromise) {
                await startPromise;
                return;
            }
            shouldRun = true;
            startPromise = (async () => {
                if (!adapter.isConfigured()) {
                    log.debug("disabled");
                    return;
                }
                const client = await createOperatorApprovalsGatewayClient({
                    config: adapter.cfg,
                    gatewayUrl: adapter.gatewayUrl,
                    clientDisplayName: adapter.clientDisplayName,
                    onEvent: handleGatewayEvent,
                    onHelloOk: () => {
                        log.debug("connected to gateway");
                    },
                    onConnectError: (err) => {
                        log.error(`connect error: ${err.message}`);
                    },
                    onClose: (code, reason) => {
                        log.debug(`gateway closed: ${code} ${reason}`);
                    },
                });
                if (!shouldRun) {
                    client.stop();
                    return;
                }
                client.start();
                gatewayClient = client;
                started = true;
            })().finally(() => {
                startPromise = null;
            });
            await startPromise;
        },
        async stop() {
            shouldRun = false;
            if (startPromise) {
                await startPromise.catch(() => { });
            }
            if (!started && !gatewayClient) {
                return;
            }
            started = false;
            for (const entry of pending.values()) {
                if (entry.timeoutId) {
                    clearTimeout(entry.timeoutId);
                }
            }
            pending.clear();
            gatewayClient?.stop();
            gatewayClient = null;
            log.debug("stopped");
        },
        handleRequested,
        handleResolved,
        handleExpired,
        async request(method, params) {
            if (!gatewayClient) {
                throw new Error(`${adapter.label}: gateway client not connected`);
            }
            return (await gatewayClient.request(method, params));
        },
    };
}
//# sourceMappingURL=exec-approval-channel-runtime.js.map