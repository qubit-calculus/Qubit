let runtimeConfigSnapshot = null;
let runtimeConfigSourceSnapshot = null;
let runtimeConfigSnapshotRefreshHandler = null;
export function setRuntimeConfigSnapshot(config, sourceConfig) {
    runtimeConfigSnapshot = config;
    runtimeConfigSourceSnapshot = sourceConfig ?? null;
}
export function resetConfigRuntimeState() {
    runtimeConfigSnapshot = null;
    runtimeConfigSourceSnapshot = null;
}
export function clearRuntimeConfigSnapshot() {
    resetConfigRuntimeState();
}
export function getRuntimeConfigSnapshot() {
    return runtimeConfigSnapshot;
}
export function getRuntimeConfigSourceSnapshot() {
    return runtimeConfigSourceSnapshot;
}
export function setRuntimeConfigSnapshotRefreshHandler(refreshHandler) {
    runtimeConfigSnapshotRefreshHandler = refreshHandler;
}
export function getRuntimeConfigSnapshotRefreshHandler() {
    return runtimeConfigSnapshotRefreshHandler;
}
//# sourceMappingURL=runtime-snapshot.js.map