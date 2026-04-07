import { killProcessTree } from "../../kill-tree.js";
import { spawnWithFallback } from "../../spawn-utils.js";
import { resolveWindowsCommandShim } from "../../windows-command.js";
import { toStringEnv } from "./env.js";
const FORCE_KILL_WAIT_FALLBACK_MS = 4000;
function resolveCommand(command) {
    return resolveWindowsCommandShim({
        command,
        cmdCommands: ["npm", "pnpm", "yarn", "npx"],
    });
}
function isServiceManagedRuntime() {
    return Boolean(process.env.QUBIT_SERVICE_MARKER?.trim());
}
export async function createChildAdapter(params) {
    const resolvedArgv = [...params.argv];
    resolvedArgv[0] = resolveCommand(resolvedArgv[0] ?? "");
    const stdinMode = params.stdinMode ?? (params.input !== undefined ? "pipe-closed" : "inherit");
    // In service-managed mode keep children attached so systemd/launchd can
    // stop the full process tree reliably. Outside service mode preserve the
    // existing POSIX detached behavior.
    const useDetached = process.platform !== "win32" && !isServiceManagedRuntime();
    const options = {
        cwd: params.cwd,
        env: params.env ? toStringEnv(params.env) : undefined,
        stdio: ["pipe", "pipe", "pipe"],
        detached: useDetached,
        windowsHide: true,
        windowsVerbatimArguments: params.windowsVerbatimArguments,
    };
    if (stdinMode === "inherit") {
        options.stdio = ["inherit", "pipe", "pipe"];
    }
    else {
        options.stdio = ["pipe", "pipe", "pipe"];
    }
    const spawned = await spawnWithFallback({
        argv: resolvedArgv,
        options,
        fallbacks: useDetached
            ? [
                {
                    label: "no-detach",
                    options: { detached: false },
                },
            ]
            : [],
    });
    const child = spawned.child;
    if (child.stdin) {
        if (params.input !== undefined) {
            child.stdin.write(params.input);
            child.stdin.end();
        }
        else if (stdinMode === "pipe-closed") {
            child.stdin.end();
        }
    }
    const stdin = child.stdin
        ? {
            destroyed: false,
            write: (data, cb) => {
                try {
                    child.stdin.write(data, cb);
                }
                catch (err) {
                    cb?.(err);
                }
            },
            end: () => {
                try {
                    child.stdin.end();
                }
                catch {
                    // ignore close errors
                }
            },
            destroy: () => {
                try {
                    child.stdin.destroy();
                }
                catch {
                    // ignore destroy errors
                }
            },
        }
        : undefined;
    const onStdout = (listener) => {
        child.stdout.on("data", (chunk) => {
            listener(chunk.toString());
        });
    };
    const onStderr = (listener) => {
        child.stderr.on("data", (chunk) => {
            listener(chunk.toString());
        });
    };
    let waitResult = null;
    let waitError;
    let resolveWait = null;
    let rejectWait = null;
    let waitPromise = null;
    let forceKillWaitFallbackTimer = null;
    const clearForceKillWaitFallback = () => {
        if (!forceKillWaitFallbackTimer) {
            return;
        }
        clearTimeout(forceKillWaitFallbackTimer);
        forceKillWaitFallbackTimer = null;
    };
    const settleWait = (value) => {
        if (waitResult || waitError !== undefined) {
            return;
        }
        clearForceKillWaitFallback();
        waitResult = value;
        if (resolveWait) {
            const resolve = resolveWait;
            resolveWait = null;
            rejectWait = null;
            resolve(value);
        }
    };
    const rejectPendingWait = (error) => {
        if (waitResult || waitError !== undefined) {
            return;
        }
        clearForceKillWaitFallback();
        waitError = error;
        if (rejectWait) {
            const reject = rejectWait;
            resolveWait = null;
            rejectWait = null;
            reject(error);
        }
    };
    const scheduleForceKillWaitFallback = (signal) => {
        clearForceKillWaitFallback();
        // Some Windows child processes never emit `close` after a hard kill.
        forceKillWaitFallbackTimer = setTimeout(() => {
            settleWait({ code: null, signal });
        }, FORCE_KILL_WAIT_FALLBACK_MS);
        forceKillWaitFallbackTimer.unref?.();
    };
    child.once("error", (error) => {
        rejectPendingWait(error);
    });
    child.once("close", (code, signal) => {
        settleWait({ code, signal });
    });
    const wait = async () => {
        if (waitResult) {
            return waitResult;
        }
        if (waitError !== undefined) {
            throw waitError;
        }
        if (!waitPromise) {
            waitPromise = new Promise((resolve, reject) => {
                resolveWait = resolve;
                rejectWait = reject;
                if (waitResult) {
                    const settled = waitResult;
                    resolveWait = null;
                    rejectWait = null;
                    resolve(settled);
                    return;
                }
                if (waitError !== undefined) {
                    const error = waitError;
                    resolveWait = null;
                    rejectWait = null;
                    reject(error);
                }
            });
        }
        return waitPromise;
    };
    const kill = (signal) => {
        const pid = child.pid ?? undefined;
        if (signal === undefined || signal === "SIGKILL") {
            if (pid) {
                killProcessTree(pid);
            }
            try {
                child.kill("SIGKILL");
            }
            catch {
                // ignore kill errors
            }
            scheduleForceKillWaitFallback("SIGKILL");
            return;
        }
        try {
            child.kill(signal);
        }
        catch {
            // ignore kill errors for non-kill signals
        }
    };
    const dispose = () => {
        clearForceKillWaitFallback();
        child.removeAllListeners();
    };
    return {
        pid: child.pid ?? undefined,
        stdin,
        onStdout,
        onStderr,
        wait,
        kill,
        dispose,
    };
}
//# sourceMappingURL=child.js.map