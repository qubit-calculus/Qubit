import { findLatestTaskFlowForOwnerKey, getTaskFlowById, listTaskFlowsForOwnerKey, } from "./task-flow-registry.js";
function normalizeOwnerKey(ownerKey) {
    const trimmed = ownerKey?.trim();
    return trimmed ? trimmed : undefined;
}
function canOwnerAccessFlow(flow, callerOwnerKey) {
    return normalizeOwnerKey(flow.ownerKey) === normalizeOwnerKey(callerOwnerKey);
}
export function getTaskFlowByIdForOwner(params) {
    const flow = getTaskFlowById(params.flowId);
    return flow && canOwnerAccessFlow(flow, params.callerOwnerKey) ? flow : undefined;
}
export function listTaskFlowsForOwner(params) {
    const ownerKey = normalizeOwnerKey(params.callerOwnerKey);
    return ownerKey ? listTaskFlowsForOwnerKey(ownerKey) : [];
}
export function findLatestTaskFlowForOwner(params) {
    const ownerKey = normalizeOwnerKey(params.callerOwnerKey);
    return ownerKey ? findLatestTaskFlowForOwnerKey(ownerKey) : undefined;
}
export function resolveTaskFlowForLookupTokenForOwner(params) {
    const direct = getTaskFlowByIdForOwner({
        flowId: params.token,
        callerOwnerKey: params.callerOwnerKey,
    });
    if (direct) {
        return direct;
    }
    const normalizedToken = normalizeOwnerKey(params.token);
    const normalizedCallerOwnerKey = normalizeOwnerKey(params.callerOwnerKey);
    if (!normalizedToken || normalizedToken !== normalizedCallerOwnerKey) {
        return undefined;
    }
    return findLatestTaskFlowForOwner({ callerOwnerKey: normalizedCallerOwnerKey });
}
//# sourceMappingURL=task-flow-owner-access.js.map