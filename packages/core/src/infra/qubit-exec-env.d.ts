export declare const QUBIT_CLI_ENV_VAR = "QUBIT_CLI";
export declare const QUBIT_CLI_ENV_VALUE = "1";
export declare function markQubitExecEnv<T extends Record<string, string | undefined>>(env: T): T;
export declare function ensureQubitExecMarkerOnProcess(env?: NodeJS.ProcessEnv): NodeJS.ProcessEnv;
//# sourceMappingURL=qubit-exec-env.d.ts.map