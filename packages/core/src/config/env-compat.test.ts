import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveEnv, _resetWarnings } from "./env-compat.js";

/**
 * Inline env override helper (avoids importing test-helpers.ts which has
 * a broken transitive dependency on ../../test/helpers/temp-home.js).
 */
async function withEnvOverride<T>(
  overrides: Record<string, string | undefined>,
  fn: () => Promise<T>,
): Promise<T> {
  const saved: Record<string, string | undefined> = {};
  for (const key of Object.keys(overrides)) {
    saved[key] = process.env[key];
    if (overrides[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = overrides[key];
    }
  }
  try {
    return await fn();
  } finally {
    for (const key of Object.keys(saved)) {
      if (saved[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = saved[key];
      }
    }
  }
}

describe("resolveEnv", () => {
  beforeEach(() => {
    _resetWarnings();
  });

  afterEach(() => {
    _resetWarnings();
  });

  it("returns QUBIT_ value when set", async () => {
    await withEnvOverride({ QUBIT_GATEWAY_TOKEN: "qubit-val" }, async () => {
      expect(resolveEnv("QUBIT_GATEWAY_TOKEN")).toBe("qubit-val");
    });
  });

  it("falls back to OPENCLAW_ when QUBIT_ is not set", async () => {
    await withEnvOverride(
      { QUBIT_GATEWAY_TOKEN: undefined, OPENCLAW_GATEWAY_TOKEN: "openclaw-val" },
      async () => {
        expect(resolveEnv("QUBIT_GATEWAY_TOKEN")).toBe("openclaw-val");
      },
    );
  });

  it("falls back to CLAUDE_CODE_ when neither QUBIT_ nor OPENCLAW_ is set", async () => {
    await withEnvOverride(
      {
        QUBIT_ENTRYPOINT: undefined,
        OPENCLAW_ENTRYPOINT: undefined,
        CLAUDE_CODE_ENTRYPOINT: "cc-val",
      },
      async () => {
        expect(resolveEnv("QUBIT_ENTRYPOINT")).toBe("cc-val");
      },
    );
  });

  it("QUBIT_ takes priority over OPENCLAW_ when both are set", async () => {
    await withEnvOverride(
      { QUBIT_GATEWAY_TOKEN: "qubit-wins", OPENCLAW_GATEWAY_TOKEN: "openclaw-loses" },
      async () => {
        expect(resolveEnv("QUBIT_GATEWAY_TOKEN")).toBe("qubit-wins");
      },
    );
  });

  it("logs deprecation warning once per legacy variable name", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      await withEnvOverride(
        { QUBIT_GATEWAY_TOKEN: undefined, OPENCLAW_GATEWAY_TOKEN: "legacy" },
        async () => {
          resolveEnv("QUBIT_GATEWAY_TOKEN");
          resolveEnv("QUBIT_GATEWAY_TOKEN");
          resolveEnv("QUBIT_GATEWAY_TOKEN");

          expect(warnSpy).toHaveBeenCalledTimes(1);
          expect(warnSpy).toHaveBeenCalledWith(
            "[Qubit] Deprecation: OPENCLAW_GATEWAY_TOKEN → rename to QUBIT_GATEWAY_TOKEN",
          );
        },
      );
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("returns undefined when no variable is set", async () => {
    await withEnvOverride(
      {
        QUBIT_NONEXISTENT: undefined,
        OPENCLAW_NONEXISTENT: undefined,
        CLAUDE_CODE_NONEXISTENT: undefined,
      },
      async () => {
        expect(resolveEnv("QUBIT_NONEXISTENT")).toBeUndefined();
      },
    );
  });

  it("passes through non-QUBIT_ prefixed names without fallback", async () => {
    await withEnvOverride({ PATH: "/usr/bin" }, async () => {
      expect(resolveEnv("PATH")).toBe("/usr/bin");
    });
  });

  it("treats empty string as unset and falls back", async () => {
    await withEnvOverride(
      { QUBIT_API_KEY: "", OPENCLAW_API_KEY: "fallback-val" },
      async () => {
        expect(resolveEnv("QUBIT_API_KEY")).toBe("fallback-val");
      },
    );
  });
});
