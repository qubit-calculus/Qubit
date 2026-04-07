function buildApprovalCapabilityFromLegacyPlugin(plugin) {
    const authorizeActorAction = plugin?.auth?.authorizeActorAction;
    const getActionAvailabilityState = plugin?.auth?.getActionAvailabilityState;
    const resolveApproveCommandBehavior = plugin?.auth?.resolveApproveCommandBehavior;
    const approvals = plugin?.approvals;
    if (!authorizeActorAction &&
        !getActionAvailabilityState &&
        !resolveApproveCommandBehavior &&
        !approvals?.delivery &&
        !approvals?.render &&
        !approvals?.native) {
        return undefined;
    }
    return {
        authorizeActorAction,
        getActionAvailabilityState,
        resolveApproveCommandBehavior,
        delivery: approvals?.delivery,
        render: approvals?.render,
        native: approvals?.native,
    };
}
export function resolveChannelApprovalCapability(plugin) {
    const capability = plugin?.approvalCapability;
    const legacyCapability = buildApprovalCapabilityFromLegacyPlugin(plugin);
    if (!capability) {
        return legacyCapability;
    }
    if (!legacyCapability) {
        return capability;
    }
    return {
        authorizeActorAction: capability.authorizeActorAction ?? legacyCapability.authorizeActorAction,
        getActionAvailabilityState: capability.getActionAvailabilityState ?? legacyCapability.getActionAvailabilityState,
        resolveApproveCommandBehavior: capability.resolveApproveCommandBehavior ?? legacyCapability.resolveApproveCommandBehavior,
        delivery: capability.delivery ?? legacyCapability.delivery,
        render: capability.render ?? legacyCapability.render,
        native: capability.native ?? legacyCapability.native,
    };
}
export function resolveChannelApprovalAdapter(plugin) {
    const capability = resolveChannelApprovalCapability(plugin);
    if (!capability) {
        return undefined;
    }
    if (!capability.delivery && !capability.render && !capability.native) {
        return undefined;
    }
    return {
        delivery: capability.delivery,
        render: capability.render,
        native: capability.native,
    };
}
//# sourceMappingURL=approvals.js.map