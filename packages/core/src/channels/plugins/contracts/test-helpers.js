import { expect } from "vitest";
import { normalizeChatType } from "../../chat-type.js";
import { resolveConversationLabel } from "../../conversation-label.js";
import { validateSenderIdentity } from "../../sender-identity.js";
export function primeChannelOutboundSendMock(sendMock, fallbackResult, sendResults = []) {
    sendMock.mockReset();
    if (sendResults.length === 0) {
        sendMock.mockResolvedValue(fallbackResult);
        return;
    }
    for (const result of sendResults) {
        sendMock.mockResolvedValueOnce(result);
    }
}
export function expectChannelInboundContextContract(ctx) {
    expect(validateSenderIdentity(ctx)).toEqual([]);
    expect(ctx.Body).toBeTypeOf("string");
    expect(ctx.BodyForAgent).toBeTypeOf("string");
    expect(ctx.BodyForCommands).toBeTypeOf("string");
    const chatType = normalizeChatType(ctx.ChatType);
    if (chatType && chatType !== "direct") {
        const label = ctx.ConversationLabel?.trim() || resolveConversationLabel(ctx);
        expect(label).toBeTruthy();
    }
}
//# sourceMappingURL=test-helpers.js.map