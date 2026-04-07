export const qubit_CLI_ENV_VAR = "qubit_CLI";
export const qubit_CLI_ENV_VALUE = "1";

export function markqubitExecEnv<T extends Record<string, string | undefined>>(env: T): T {
  return {
    ...env,
    [qubit_CLI_ENV_VAR]: qubit_CLI_ENV_VALUE,
  };
}

export function ensurequbitExecMarkerOnProcess(
  env: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  env[qubit_CLI_ENV_VAR] = qubit_CLI_ENV_VALUE;
  return env;
}
