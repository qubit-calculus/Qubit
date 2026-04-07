type ExecApprovalFollowupParams = {
    approvalId: string;
    sessionKey?: string;
    turnSourceChannel?: string;
    turnSourceTo?: string;
    turnSourceAccountId?: string;
    turnSourceThreadId?: string | number;
    resultText: string;
};
export declare function buildExecApprovalFollowupPrompt(resultText: string): string;
export declare function sendExecApprovalFollowup(params: ExecApprovalFollowupParams): Promise<boolean>;
export {};
//# sourceMappingURL=bash-tools.exec-approval-followup.d.ts.map