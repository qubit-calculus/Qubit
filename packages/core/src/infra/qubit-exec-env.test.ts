import { describe, expect, it } from "vitest";
import {
  ensureQubitExecMarkerOnProcess,
  markQubitExecEnv,
  QUBIT_CLI_ENV_VALUE,
  QUBIT_CLI_ENV_VAR,
} from "./qubit-exec-env.js";

describe("markQubitExecEnv", () => {
  it("returns a cloned env object with the exec marker set", () => {
    const env = { PATH: "/usr/bin", QUBIT_CLI: "0" };
    const marked = markQubitExecEnv(env);

    expect(marked).toEqual({
      PATH: "/usr/bin",
      QUBIT_CLI: QUBIT_CLI_ENV_VALUE,
    });
    expect(marked).not.toBe(env);
    expect(env.QUBIT_CLI).toBe("0");
  });
});

describe("ensureQubitExecMarkerOnProcess", () => {
  it.each([
    {
      name: "mutates and returns the provided process env",
      env: { PATH: "/usr/bin" } as NodeJS.ProcessEnv,
    },
    {
      name: "overwrites an existing marker on the provided process env",
      env: { PATH: "/usr/bin", [QUBIT_CLI_ENV_VAR]: "0" } as NodeJS.ProcessEnv,
    },
  ])("$name", ({ env }) => {
    expect(ensureQubitExecMarkerOnProcess(env)).toBe(env);
    expect(env[QUBIT_CLI_ENV_VAR]).toBe(QUBIT_CLI_ENV_VALUE);
  });

  it("defaults to mutating process.env when no env object is provided", () => {
    const previous = process.env[QUBIT_CLI_ENV_VAR];
    delete process.env[QUBIT_CLI_ENV_VAR];

    try {
      expect(ensureQubitExecMarkerOnProcess()).toBe(process.env);
      expect(process.env[QUBIT_CLI_ENV_VAR]).toBe(QUBIT_CLI_ENV_VALUE);
    } finally {
      if (previous === undefined) {
        delete process.env[QUBIT_CLI_ENV_VAR];
      } else {
        process.env[QUBIT_CLI_ENV_VAR] = previous;
      }
    }
  });
});
