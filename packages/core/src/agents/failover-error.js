import { readErrorName } from "../infra/errors.js";
import { isTimeoutErrorMessage } from "./pi-embedded-helpers.js";
import { classifyFailoverSignal, } from "./pi-embedded-helpers/errors.js";
const ABORT_TIMEOUT_RE = /request was aborted|request aborted/i;
export class FailoverError extends Error {
    reason;
    provider;
    model;
    profileId;
    status;
    code;
    constructor(message, params) {
        super(message, { cause: params.cause });
        this.name = "FailoverError";
        this.reason = params.reason;
        this.provider = params.provider;
        this.model = params.model;
        this.profileId = params.profileId;
        this.status = params.status;
        this.code = params.code;
    }
}
export function isFailoverError(err) {
    return err instanceof FailoverError;
}
export function resolveFailoverStatus(reason) {
    switch (reason) {
        case "billing":
            return 402;
        case "rate_limit":
            return 429;
        case "overloaded":
            return 503;
        case "auth":
            return 401;
        case "auth_permanent":
            return 403;
        case "timeout":
            return 408;
        case "format":
            return 400;
        case "model_not_found":
            return 404;
        case "session_expired":
            return 410; // Gone - session no longer exists
        default:
            return undefined;
    }
}
function findErrorProperty(err, reader, seen = new Set()) {
    const direct = reader(err);
    if (direct !== undefined) {
        return direct;
    }
    if (!err || typeof err !== "object") {
        return undefined;
    }
    if (seen.has(err)) {
        return undefined;
    }
    seen.add(err);
    const candidate = err;
    return (findErrorProperty(candidate.error, reader, seen) ??
        findErrorProperty(candidate.cause, reader, seen));
}
function readDirectStatusCode(err) {
    if (!err || typeof err !== "object") {
        return undefined;
    }
    const candidate = err.status ??
        err.statusCode;
    if (typeof candidate === "number") {
        return candidate;
    }
    if (typeof candidate === "string" && /^\d+$/.test(candidate)) {
        return Number(candidate);
    }
    return undefined;
}
function getStatusCode(err) {
    return findErrorProperty(err, readDirectStatusCode);
}
function readDirectErrorCode(err) {
    if (!err || typeof err !== "object") {
        return undefined;
    }
    const directCode = err.code;
    if (typeof directCode === "string") {
        const trimmed = directCode.trim();
        return trimmed ? trimmed : undefined;
    }
    const status = err.status;
    if (typeof status !== "string" || /^\d+$/.test(status)) {
        return undefined;
    }
    const trimmed = status.trim();
    return trimmed ? trimmed : undefined;
}
function getErrorCode(err) {
    return findErrorProperty(err, readDirectErrorCode);
}
function readDirectProvider(err) {
    if (!err || typeof err !== "object") {
        return undefined;
    }
    const provider = err.provider;
    if (typeof provider !== "string") {
        return undefined;
    }
    const trimmed = provider.trim();
    return trimmed || undefined;
}
function getProvider(err) {
    return findErrorProperty(err, readDirectProvider);
}
function readDirectErrorMessage(err) {
    if (err instanceof Error) {
        return err.message || undefined;
    }
    if (typeof err === "string") {
        return err || undefined;
    }
    if (typeof err === "number" || typeof err === "boolean" || typeof err === "bigint") {
        return String(err);
    }
    if (typeof err === "symbol") {
        return err.description ?? undefined;
    }
    if (err && typeof err === "object") {
        const message = err.message;
        if (typeof message === "string") {
            return message || undefined;
        }
    }
    return undefined;
}
function getErrorMessage(err) {
    return findErrorProperty(err, readDirectErrorMessage) ?? "";
}
function getErrorCause(err) {
    if (!err || typeof err !== "object" || !("cause" in err)) {
        return undefined;
    }
    return err.cause;
}
function hasTimeoutHint(err) {
    if (!err) {
        return false;
    }
    if (readErrorName(err) === "TimeoutError") {
        return true;
    }
    const message = getErrorMessage(err);
    return Boolean(message && isTimeoutErrorMessage(message));
}
export function isTimeoutError(err) {
    if (hasTimeoutHint(err)) {
        return true;
    }
    if (!err || typeof err !== "object") {
        return false;
    }
    if (readErrorName(err) !== "AbortError") {
        return false;
    }
    const message = getErrorMessage(err);
    if (message && ABORT_TIMEOUT_RE.test(message)) {
        return true;
    }
    const cause = "cause" in err ? err.cause : undefined;
    const reason = "reason" in err ? err.reason : undefined;
    return hasTimeoutHint(cause) || hasTimeoutHint(reason);
}
function failoverReasonFromClassification(classification) {
    return classification?.kind === "reason" ? classification.reason : null;
}
function normalizeErrorSignal(err) {
    const message = getErrorMessage(err);
    return {
        status: getStatusCode(err),
        code: getErrorCode(err),
        message: message || undefined,
        provider: getProvider(err),
    };
}
function resolveFailoverClassificationFromError(err) {
    if (isFailoverError(err)) {
        return {
            kind: "reason",
            reason: err.reason,
        };
    }
    const classification = classifyFailoverSignal(normalizeErrorSignal(err));
    if (!classification || classification.kind === "context_overflow") {
        // Let wrapped causes override parent timeout/overflow guesses.
        const cause = getErrorCause(err);
        if (cause && cause !== err) {
            const causeClassification = resolveFailoverClassificationFromError(cause);
            if (causeClassification) {
                return causeClassification;
            }
        }
    }
    if (classification) {
        return classification;
    }
    if (isTimeoutError(err)) {
        return {
            kind: "reason",
            reason: "timeout",
        };
    }
    return null;
}
export function resolveFailoverReasonFromError(err) {
    return failoverReasonFromClassification(resolveFailoverClassificationFromError(err));
}
export function describeFailoverError(err) {
    if (isFailoverError(err)) {
        return {
            message: err.message,
            reason: err.reason,
            status: err.status,
            code: err.code,
        };
    }
    const signal = normalizeErrorSignal(err);
    const message = signal.message ?? String(err);
    return {
        message,
        reason: resolveFailoverReasonFromError(err) ?? undefined,
        status: signal.status,
        code: signal.code,
    };
}
export function coerceToFailoverError(err, context) {
    if (isFailoverError(err)) {
        return err;
    }
    const reason = resolveFailoverReasonFromError(err);
    if (!reason) {
        return null;
    }
    const signal = normalizeErrorSignal(err);
    const message = signal.message ?? String(err);
    const status = signal.status ?? resolveFailoverStatus(reason);
    const code = signal.code;
    return new FailoverError(message, {
        reason,
        provider: context?.provider,
        model: context?.model,
        profileId: context?.profileId,
        status,
        code,
        cause: err instanceof Error ? err : undefined,
    });
}
//# sourceMappingURL=failover-error.js.map