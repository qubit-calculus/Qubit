import { vi } from "vitest";
export function createInboundContextCapture() {
    return { ctx: undefined };
}
export function buildDispatchInboundCaptureMock(actual, setCtx) {
    const dispatchInboundMessage = vi.fn(async (params) => {
        setCtx(params.ctx);
        return { queuedFinal: false, counts: { tool: 0, block: 0, final: 0 } };
    });
    return {
        ...actual,
        dispatchInboundMessage,
        dispatchInboundMessageWithDispatcher: dispatchInboundMessage,
        dispatchInboundMessageWithBufferedDispatcher: dispatchInboundMessage,
    };
}
export async function buildDispatchInboundContextCapture(loadActual, capture) {
    const actual = await loadActual();
    return buildDispatchInboundCaptureMock(actual, (ctx) => {
        capture.ctx = ctx;
    });
}
export const inboundCtxCapture = createInboundContextCapture();
//# sourceMappingURL=inbound-testkit.js.map