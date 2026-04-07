import type { ChannelApprovalKind, ChannelApprovalNativeAdapter, ChannelApprovalNativeSurface, ChannelApprovalNativeTarget } from "../channels/plugins/types.adapters.js";
import type { QubitConfig } from "../config/config.js";
import type { ExecApprovalRequest } from "./exec-approvals.js";
import type { PluginApprovalRequest } from "./plugin-approvals.js";
type ApprovalRequest = ExecApprovalRequest | PluginApprovalRequest;
export type ChannelApprovalNativePlannedTarget = {
    surface: ChannelApprovalNativeSurface;
    target: ChannelApprovalNativeTarget;
    reason: "preferred" | "fallback";
};
export type ChannelApprovalNativeDeliveryPlan = {
    targets: ChannelApprovalNativePlannedTarget[];
    originTarget: ChannelApprovalNativeTarget | null;
    notifyOriginWhenDmOnly: boolean;
};
export declare function resolveChannelNativeApprovalDeliveryPlan(params: {
    cfg: QubitConfig;
    accountId?: string | null;
    approvalKind: ChannelApprovalKind;
    request: ApprovalRequest;
    adapter?: ChannelApprovalNativeAdapter | null;
}): Promise<ChannelApprovalNativeDeliveryPlan>;
export {};
//# sourceMappingURL=approval-native-delivery.d.ts.map