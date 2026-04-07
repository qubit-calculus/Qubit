export const QUBIT_CLI_ENV_VAR = "QUBIT_CLI";
export const QUBIT_CLI_ENV_VALUE = "1";
export function markQubitExecEnv(env) {
    return {
        ...env,
        [QUBIT_CLI_ENV_VAR]: QUBIT_CLI_ENV_VALUE,
    };
}
export function ensureQubitExecMarkerOnProcess(env = process.env) {
    env[QUBIT_CLI_ENV_VAR] = QUBIT_CLI_ENV_VALUE;
    return env;
}
//# sourceMappingURL=qubit-exec-env.js.map