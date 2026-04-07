import { hasConfiguredSecretInput, normalizeResolvedSecretInputString, } from "../../config/types.secrets.js";
export function hasConfiguredMemorySecretInput(value) {
    return hasConfiguredSecretInput(value);
}
export function resolveMemorySecretInputString(params) {
    return normalizeResolvedSecretInputString({
        value: params.value,
        path: params.path,
    });
}
//# sourceMappingURL=secret-input.js.map