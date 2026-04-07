import os from "node:os";
import path from "node:path";
import { resolveStateDir } from "../config/paths.js";
export function resolveTaskStateDir(env = process.env) {
    const explicit = env.QUBIT_STATE_DIR?.trim();
    if (explicit) {
        return resolveStateDir(env);
    }
    if (env.VITEST || env.NODE_ENV === "test") {
        return path.join(os.tmpdir(), "qubit-test-state", String(process.pid));
    }
    return resolveStateDir(env);
}
export function resolveTaskRegistryDir(env = process.env) {
    return path.join(resolveTaskStateDir(env), "tasks");
}
export function resolveTaskRegistrySqlitePath(env = process.env) {
    return path.join(resolveTaskRegistryDir(env), "runs.sqlite");
}
//# sourceMappingURL=task-registry.paths.js.map