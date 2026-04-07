import { resolveChannelNativeApprovalDeliveryPlan, } from "./approval-native-delivery.js";
import { createExecApprovalChannelRuntime, } from "./exec-approval-channel-runtime.js";
function buildTargetKey(target) {
    return `${target.to}:${target.threadId == null ? "" : String(target.threadId)}`;
}
export async function deliverApprovalRequestViaChannelNativePlan(params) {
    const deliveryPlan = await resolveChannelNativeApprovalDeliveryPlan({
        cfg: params.cfg,
        accountId: params.accountId,
        approvalKind: params.approvalKind,
        request: params.request,
        adapter: params.adapter,
    });
    const originTargetKey = deliveryPlan.originTarget
        ? buildTargetKey(deliveryPlan.originTarget)
        : null;
    const plannedTargetKeys = new Set(deliveryPlan.targets.map((plannedTarget) => buildTargetKey(plannedTarget.target)));
    if (deliveryPlan.notifyOriginWhenDmOnly &&
        deliveryPlan.originTarget &&
        (originTargetKey == null || !plannedTargetKeys.has(originTargetKey))) {
        try {
            await params.sendOriginNotice?.({
                originTarget: deliveryPlan.originTarget,
                request: params.request,
            });
        }
        catch (error) {
            params.onOriginNoticeError?.({
                error,
                originTarget: deliveryPlan.originTarget,
                request: params.request,
            });
        }
    }
    const deliveredKeys = new Set();
    const pendingEntries = [];
    for (const plannedTarget of deliveryPlan.targets) {
        try {
            const preparedTarget = await params.prepareTarget({
                plannedTarget,
                request: params.request,
            });
            if (!preparedTarget) {
                continue;
            }
            if (deliveredKeys.has(preparedTarget.dedupeKey)) {
                params.onDuplicateSkipped?.({
                    plannedTarget,
                    preparedTarget,
                    request: params.request,
                });
                continue;
            }
            const entry = await params.deliverTarget({
                plannedTarget,
                preparedTarget: preparedTarget.target,
                request: params.request,
            });
            if (!entry) {
                continue;
            }
            deliveredKeys.add(preparedTarget.dedupeKey);
            pendingEntries.push(entry);
            params.onDelivered?.({
                plannedTarget,
                preparedTarget,
                request: params.request,
                entry,
            });
        }
        catch (error) {
            params.onDeliveryError?.({
                error,
                plannedTarget,
                request: params.request,
            });
        }
    }
    return pendingEntries;
}
function defaultResolveApprovalKind(request) {
    return request.id.startsWith("plugin:") ? "plugin" : "exec";
}
export function createChannelNativeApprovalRuntime(adapter) {
    const nowMs = adapter.nowMs ?? Date.now;
    const resolveApprovalKind = adapter.resolveApprovalKind ?? ((request) => defaultResolveApprovalKind(request));
    return createExecApprovalChannelRuntime({
        label: adapter.label,
        clientDisplayName: adapter.clientDisplayName,
        cfg: adapter.cfg,
        gatewayUrl: adapter.gatewayUrl,
        eventKinds: adapter.eventKinds,
        isConfigured: adapter.isConfigured,
        shouldHandle: adapter.shouldHandle,
        finalizeResolved: adapter.finalizeResolved,
        finalizeExpired: adapter.finalizeExpired,
        nowMs,
        deliverRequested: async (request) => {
            const approvalKind = resolveApprovalKind(request);
            const pendingContent = await adapter.buildPendingContent({
                request,
                approvalKind,
                nowMs: nowMs(),
            });
            return await deliverApprovalRequestViaChannelNativePlan({
                cfg: adapter.cfg,
                accountId: adapter.accountId,
                approvalKind,
                request,
                adapter: adapter.nativeAdapter,
                sendOriginNotice: adapter.sendOriginNotice
                    ? async ({ originTarget, request }) => {
                        await adapter.sendOriginNotice?.({
                            originTarget,
                            request,
                            approvalKind,
                            pendingContent,
                        });
                    }
                    : undefined,
                prepareTarget: async ({ plannedTarget, request }) => await adapter.prepareTarget({
                    plannedTarget,
                    request,
                    approvalKind,
                    pendingContent,
                }),
                deliverTarget: async ({ plannedTarget, preparedTarget, request }) => await adapter.deliverTarget({
                    plannedTarget,
                    preparedTarget,
                    request,
                    approvalKind,
                    pendingContent,
                }),
                onOriginNoticeError: adapter.onOriginNoticeError
                    ? ({ error, originTarget, request }) => {
                        adapter.onOriginNoticeError?.({
                            error,
                            originTarget,
                            request,
                            approvalKind,
                            pendingContent,
                        });
                    }
                    : undefined,
                onDeliveryError: adapter.onDeliveryError
                    ? ({ error, plannedTarget, request }) => {
                        adapter.onDeliveryError?.({
                            error,
                            plannedTarget,
                            request,
                            approvalKind,
                            pendingContent,
                        });
                    }
                    : undefined,
                onDuplicateSkipped: adapter.onDuplicateSkipped
                    ? ({ plannedTarget, preparedTarget, request }) => {
                        adapter.onDuplicateSkipped?.({
                            plannedTarget,
                            preparedTarget,
                            request,
                            approvalKind,
                            pendingContent,
                        });
                    }
                    : undefined,
                onDelivered: adapter.onDelivered
                    ? ({ plannedTarget, preparedTarget, request, entry }) => {
                        adapter.onDelivered?.({
                            plannedTarget,
                            preparedTarget,
                            request,
                            approvalKind,
                            pendingContent,
                            entry,
                        });
                    }
                    : undefined,
            });
        },
    });
}
//# sourceMappingURL=approval-native-runtime.js.map