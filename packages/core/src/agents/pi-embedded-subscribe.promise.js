export function isPromiseLike(value) {
    return Boolean(value &&
        (typeof value === "object" || typeof value === "function") &&
        "then" in value &&
        typeof value.then === "function");
}
//# sourceMappingURL=pi-embedded-subscribe.promise.js.map