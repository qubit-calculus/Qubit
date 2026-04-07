export const QUBIT_CLI_ENV_VAR = "QUBIT_CLI";
export const QUBIT_CLI_ENV_VALUE = "1";

export function markQubitExecEnv<T extends Record<string, string | undefined>>(env: T): T {
  return {
    ...env,
    [QUBIT_CLI_ENV_VAR]: QUBIT_CLI_ENV_VALUE,
  };
}

export function ensureQubitExecMarkerOnProcess(
  env: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  env[QUBIT_CLI_ENV_VAR] = QUBIT_CLI_ENV_VALUE;
  return env;
}
