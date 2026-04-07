import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  ensureDir,
  resolveConfigDir,
  resolveHomeDir,
  resolveUserPath,
  shortenHomeInString,
  shortenHomePath,
  sleep,
} from "./utils.js";

async function withTempDir<T>(
  prefix: string,
  run: (dir: string) => T | Promise<T>,
): Promise<Awaited<T>> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try {
    return await run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe("ensureDir", () => {
  it("creates nested directory", async () => {
    await withTempDir("qubit-test-", async (tmp) => {
      const target = path.join(tmp, "nested", "dir");
      await ensureDir(target);
      expect(fs.existsSync(target)).toBe(true);
    });
  });
});

describe("sleep", () => {
  it("resolves after delay using fake timers", async () => {
    vi.useFakeTimers();
    const promise = sleep(1000);
    vi.advanceTimersByTime(1000);
    await expect(promise).resolves.toBeUndefined();
    vi.useRealTimers();
  });
});

describe("resolveConfigDir", () => {
  it("prefers ~/.qubit when legacy dir is missing", async () => {
    const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "qubit-config-dir-"));
    try {
      const newDir = path.join(root, ".qubit");
      await fs.promises.mkdir(newDir, { recursive: true });
      const resolved = resolveConfigDir({} as NodeJS.ProcessEnv, () => root);
      expect(resolved).toBe(newDir);
    } finally {
      await fs.promises.rm(root, { recursive: true, force: true });
    }
  });

  it("expands qubit_STATE_DIR using the provided env", () => {
    const env = {
      HOME: "/tmp/qubit-home",
      qubit_STATE_DIR: "~/state",
    } as NodeJS.ProcessEnv;

    expect(resolveConfigDir(env)).toBe(path.resolve("/tmp/qubit-home", "state"));
  });
});

describe("resolveHomeDir", () => {
  it("prefers qubit_HOME over HOME", () => {
    vi.stubEnv("qubit_HOME", "/srv/qubit-home");
    vi.stubEnv("HOME", "/home/other");

    expect(resolveHomeDir()).toBe(path.resolve("/srv/qubit-home"));

    vi.unstubAllEnvs();
  });
});

describe("shortenHomePath", () => {
  it("uses $qubit_HOME prefix when qubit_HOME is set", () => {
    vi.stubEnv("qubit_HOME", "/srv/qubit-home");
    vi.stubEnv("HOME", "/home/other");

    expect(shortenHomePath(`${path.resolve("/srv/qubit-home")}/.qubit/qubit.json`)).toBe(
      "$qubit_HOME/.qubit/qubit.json",
    );

    vi.unstubAllEnvs();
  });
});

describe("shortenHomeInString", () => {
  it("uses $qubit_HOME replacement when qubit_HOME is set", () => {
    vi.stubEnv("qubit_HOME", "/srv/qubit-home");
    vi.stubEnv("HOME", "/home/other");

    expect(
      shortenHomeInString(`config: ${path.resolve("/srv/qubit-home")}/.qubit/qubit.json`),
    ).toBe("config: $qubit_HOME/.qubit/qubit.json");

    vi.unstubAllEnvs();
  });
});

describe("resolveUserPath", () => {
  it("expands ~ to home dir", () => {
    expect(resolveUserPath("~", {}, () => "/Users/thoffman")).toBe(path.resolve("/Users/thoffman"));
  });

  it("expands ~/ to home dir", () => {
    expect(resolveUserPath("~/qubit", {}, () => "/Users/thoffman")).toBe(
      path.resolve("/Users/thoffman", "qubit"),
    );
  });

  it("resolves relative paths", () => {
    expect(resolveUserPath("tmp/dir")).toBe(path.resolve("tmp/dir"));
  });

  it("prefers qubit_HOME for tilde expansion", () => {
    vi.stubEnv("qubit_HOME", "/srv/qubit-home");
    vi.stubEnv("HOME", "/home/other");

    expect(resolveUserPath("~/qubit")).toBe(path.resolve("/srv/qubit-home", "qubit"));

    vi.unstubAllEnvs();
  });

  it("uses the provided env for tilde expansion", () => {
    const env = {
      HOME: "/tmp/qubit-home",
      qubit_HOME: "/srv/qubit-home",
    } as NodeJS.ProcessEnv;

    expect(resolveUserPath("~/qubit", env)).toBe(path.resolve("/srv/qubit-home", "qubit"));
  });

  it("keeps blank paths blank", () => {
    expect(resolveUserPath("")).toBe("");
    expect(resolveUserPath("   ")).toBe("");
  });

  it("returns empty string for undefined/null input", () => {
    expect(resolveUserPath(undefined as unknown as string)).toBe("");
    expect(resolveUserPath(null as unknown as string)).toBe("");
  });
});
