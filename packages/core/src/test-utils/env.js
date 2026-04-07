import path from "node:path";
export function captureEnv(keys) {
    const snapshot = new Map();
    for (const key of keys) {
        snapshot.set(key, process.env[key]);
    }
    return {
        restore() {
            for (const [key, value] of snapshot) {
                if (value === undefined) {
                    delete process.env[key];
                }
                else {
                    process.env[key] = value;
                }
            }
        },
    };
}
function applyEnvValues(env) {
    for (const [key, value] of Object.entries(env)) {
        if (value === undefined) {
            delete process.env[key];
        }
        else {
            process.env[key] = value;
        }
    }
}
const PATH_RESOLUTION_ENV_KEYS = [
    "HOME",
    "USERPROFILE",
    "HOMEDRIVE",
    "HOMEPATH",
    "QUBIT_HOME",
    "QUBIT_STATE_DIR",
    "QUBIT_BUNDLED_PLUGINS_DIR",
    "QUBIT_DISABLE_BUNDLED_PLUGINS",
];
function resolveWindowsHomeParts(homeDir) {
    if (process.platform !== "win32") {
        return {};
    }
    const match = homeDir.match(/^([A-Za-z]:)(.*)$/);
    if (!match) {
        return {};
    }
    return {
        homeDrive: match[1],
        homePath: match[2] || "\\",
    };
}
export function createPathResolutionEnv(homeDir, env = {}) {
    const resolvedHome = path.resolve(homeDir);
    const nextEnv = {
        ...process.env,
        HOME: resolvedHome,
        USERPROFILE: resolvedHome,
        QUBIT_HOME: undefined,
        QUBIT_STATE_DIR: undefined,
        QUBIT_BUNDLED_PLUGINS_DIR: undefined,
        QUBIT_DISABLE_BUNDLED_PLUGINS: undefined,
    };
    const windowsHome = resolveWindowsHomeParts(resolvedHome);
    nextEnv.HOMEDRIVE = windowsHome.homeDrive;
    nextEnv.HOMEPATH = windowsHome.homePath;
    for (const [key, value] of Object.entries(env)) {
        nextEnv[key] = value;
    }
    return nextEnv;
}
export function withPathResolutionEnv(homeDir, env, fn) {
    const resolvedEnv = createPathResolutionEnv(homeDir, env);
    const scopedEnv = {};
    for (const key of new Set([...PATH_RESOLUTION_ENV_KEYS, ...Object.keys(env)])) {
        scopedEnv[key] = resolvedEnv[key];
    }
    return withEnv(scopedEnv, () => fn(resolvedEnv));
}
export function captureFullEnv() {
    const snapshot = { ...process.env };
    return {
        restore() {
            for (const key of Object.keys(process.env)) {
                if (!(key in snapshot)) {
                    delete process.env[key];
                }
            }
            for (const [key, value] of Object.entries(snapshot)) {
                if (value === undefined) {
                    delete process.env[key];
                }
                else {
                    process.env[key] = value;
                }
            }
        },
    };
}
export function withEnv(env, fn) {
    const snapshot = captureEnv(Object.keys(env));
    try {
        applyEnvValues(env);
        return fn();
    }
    finally {
        snapshot.restore();
    }
}
export async function withEnvAsync(env, fn) {
    const snapshot = captureEnv(Object.keys(env));
    try {
        applyEnvValues(env);
        return await fn();
    }
    finally {
        snapshot.restore();
    }
}
//# sourceMappingURL=env.js.map