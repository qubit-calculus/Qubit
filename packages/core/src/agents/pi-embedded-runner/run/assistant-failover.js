import { sanitizeForLog } from "../../../terminal/ansi.js";
import { FailoverError, resolveFailoverStatus } from "../../failover-error.js";
import { formatAssistantErrorText, formatBillingErrorMessage, isTimeoutErrorMessage, } from "../../pi-embedded-helpers.js";
import { mergeRetryFailoverReason, resolveRunFailoverDecision, } from "./failover-policy.js";
export async function handleAssistantFailover(params) {
    let overloadProfileRotations = params.overloadProfileRotations;
    let decision = params.initialDecision;
    if (decision.action === "rotate_profile") {
        if (params.lastProfileId) {
            const reason = params.timedOut ? "timeout" : params.assistantProfileFailureReason;
            await params.maybeMarkAuthProfileFailure({
                profileId: params.lastProfileId,
                reason,
                modelId: params.modelId,
            });
            if (params.timedOut && !params.isProbeSession) {
                params.warn(`Profile ${params.lastProfileId} timed out. Trying next account...`);
            }
            if (params.cloudCodeAssistFormatError) {
                params.warn(`Profile ${params.lastProfileId} hit Cloud Code Assist format error. Tool calls will be sanitized on retry.`);
            }
        }
        if (params.failoverReason === "overloaded") {
            overloadProfileRotations += 1;
            if (overloadProfileRotations > params.overloadProfileRotationLimit &&
                params.fallbackConfigured) {
                const status = resolveFailoverStatus("overloaded");
                params.warn(`overload profile rotation cap reached for ${sanitizeForLog(params.provider)}/${sanitizeForLog(params.modelId)} after ${overloadProfileRotations} rotations; escalating to model fallback`);
                params.logAssistantFailoverDecision("fallback_model", { status });
                return {
                    action: "throw",
                    overloadProfileRotations,
                    error: new FailoverError("The AI service is temporarily overloaded. Please try again in a moment.", {
                        reason: "overloaded",
                        provider: params.activeErrorContext.provider,
                        model: params.activeErrorContext.model,
                        profileId: params.lastProfileId,
                        status,
                    }),
                };
            }
        }
        if (params.failoverReason === "rate_limit") {
            params.maybeEscalateRateLimitProfileFallback({
                failoverProvider: params.activeErrorContext.provider,
                failoverModel: params.activeErrorContext.model,
                logFallbackDecision: params.logAssistantFailoverDecision,
            });
        }
        const rotated = await params.advanceAuthProfile();
        if (rotated) {
            params.logAssistantFailoverDecision("rotate_profile");
            await params.maybeBackoffBeforeOverloadFailover(params.failoverReason);
            return {
                action: "retry",
                overloadProfileRotations,
                lastRetryFailoverReason: mergeRetryFailoverReason({
                    previous: params.previousRetryFailoverReason,
                    failoverReason: params.failoverReason,
                    timedOut: params.timedOut,
                }),
            };
        }
        decision = resolveRunFailoverDecision({
            stage: "assistant",
            aborted: params.aborted,
            fallbackConfigured: params.fallbackConfigured,
            failoverFailure: params.failoverFailure,
            failoverReason: params.failoverReason,
            timedOut: params.timedOut,
            timedOutDuringCompaction: params.timedOutDuringCompaction,
            profileRotated: true,
        });
    }
    if (decision.action === "fallback_model") {
        await params.maybeBackoffBeforeOverloadFailover(params.failoverReason);
        const message = (params.lastAssistant
            ? formatAssistantErrorText(params.lastAssistant, {
                cfg: params.config,
                sessionKey: params.sessionKey,
                provider: params.activeErrorContext.provider,
                model: params.activeErrorContext.model,
            })
            : undefined) ||
            params.lastAssistant?.errorMessage?.trim() ||
            (params.timedOut
                ? "LLM request timed out."
                : params.rateLimitFailure
                    ? "LLM request rate limited."
                    : params.billingFailure
                        ? formatBillingErrorMessage(params.activeErrorContext.provider, params.activeErrorContext.model)
                        : params.authFailure
                            ? "LLM request unauthorized."
                            : "LLM request failed.");
        const status = resolveFailoverStatus(decision.reason) ?? (isTimeoutErrorMessage(message) ? 408 : undefined);
        params.logAssistantFailoverDecision("fallback_model", { status });
        return {
            action: "throw",
            overloadProfileRotations,
            error: new FailoverError(message, {
                reason: decision.reason,
                provider: params.activeErrorContext.provider,
                model: params.activeErrorContext.model,
                profileId: params.lastProfileId,
                status,
            }),
        };
    }
    if (decision.action === "surface_error") {
        params.logAssistantFailoverDecision("surface_error");
    }
    return {
        action: "continue_normal",
        overloadProfileRotations,
    };
}
//# sourceMappingURL=assistant-failover.js.map