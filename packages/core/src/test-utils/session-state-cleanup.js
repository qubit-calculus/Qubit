import { drainSessionWriteLockStateForTest } from "../agents/session-write-lock.js";
import { clearSessionStoreCaches } from "../config/sessions/store-cache.js";
import { drainSessionStoreLockQueuesForTest } from "../config/sessions/store-lock-state.js";
import { drainFileLockStateForTest } from "../infra/file-lock.js";
let fileLockDrainerForTests = null;
let sessionStoreLockQueueDrainerForTests = null;
let sessionWriteLockDrainerForTests = null;
export function setSessionStateCleanupRuntimeForTests(params) {
    if ("drainFileLockStateForTest" in params) {
        fileLockDrainerForTests = params.drainFileLockStateForTest ?? null;
    }
    if ("drainSessionStoreLockQueuesForTest" in params) {
        sessionStoreLockQueueDrainerForTests = params.drainSessionStoreLockQueuesForTest ?? null;
    }
    if ("drainSessionWriteLockStateForTest" in params) {
        sessionWriteLockDrainerForTests = params.drainSessionWriteLockStateForTest ?? null;
    }
}
export function resetSessionStateCleanupRuntimeForTests() {
    fileLockDrainerForTests = null;
    sessionStoreLockQueueDrainerForTests = null;
    sessionWriteLockDrainerForTests = null;
}
export async function cleanupSessionStateForTest() {
    await (sessionStoreLockQueueDrainerForTests ?? drainSessionStoreLockQueuesForTest)();
    clearSessionStoreCaches();
    await (fileLockDrainerForTests ?? drainFileLockStateForTest)();
    await (sessionWriteLockDrainerForTests ?? drainSessionWriteLockStateForTest)();
}
//# sourceMappingURL=session-state-cleanup.js.map