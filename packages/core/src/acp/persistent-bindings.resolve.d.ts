import type { QubitConfig } from "../config/config.js";
import type { ConversationRef } from "../infra/outbound/session-binding-service.js";
import { type ConfiguredAcpBindingSpec, type ResolvedConfiguredAcpBinding } from "./persistent-bindings.types.js";
export declare function resolveConfiguredAcpBindingRecord(params: {
    cfg: QubitConfig;
    channel: string;
    accountId: string;
    conversationId: string;
    parentConversationId?: string;
}): ResolvedConfiguredAcpBinding | null;
export declare function resolveConfiguredAcpBindingRecordForConversation(params: {
    cfg: QubitConfig;
    conversation: ConversationRef;
}): ResolvedConfiguredAcpBinding | null;
export declare function resolveConfiguredAcpBindingSpecBySessionKey(params: {
    cfg: QubitConfig;
    sessionKey: string;
}): ConfiguredAcpBindingSpec | null;
//# sourceMappingURL=persistent-bindings.resolve.d.ts.map