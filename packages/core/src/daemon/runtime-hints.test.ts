import { describe, expect, it } from "vitest";
import { buildPlatformRuntimeLogHints, buildPlatformServiceStartHints } from "./runtime-hints.js";

describe("buildPlatformRuntimeLogHints", () => {
  it("renders launchd log hints on darwin", () => {
    expect(
      buildPlatformRuntimeLogHints({
        platform: "darwin",
        env: {
          QUBIT_STATE_DIR: "/tmp/qubit-state",
          QUBIT_LOG_PREFIX: "gateway",
        },
        systemdServiceName: "qubit-gateway",
        windowsTaskName: "Qubit Gateway",
      }),
    ).toEqual([
      "Launchd stdout (if installed): /tmp/qubit-state/logs/gateway.log",
      "Launchd stderr (if installed): /tmp/qubit-state/logs/gateway.err.log",
    ]);
  });

  it("renders systemd and windows hints by platform", () => {
    expect(
      buildPlatformRuntimeLogHints({
        platform: "linux",
        systemdServiceName: "qubit-gateway",
        windowsTaskName: "Qubit Gateway",
      }),
    ).toEqual(["Logs: journalctl --user -u qubit-gateway.service -n 200 --no-pager"]);
    expect(
      buildPlatformRuntimeLogHints({
        platform: "win32",
        systemdServiceName: "qubit-gateway",
        windowsTaskName: "Qubit Gateway",
      }),
    ).toEqual(['Logs: schtasks /Query /TN "Qubit Gateway" /V /FO LIST']);
  });
});

describe("buildPlatformServiceStartHints", () => {
  it("builds platform-specific service start hints", () => {
    expect(
      buildPlatformServiceStartHints({
        platform: "darwin",
        installCommand: "qubit gateway install",
        startCommand: "qubit gateway",
        launchAgentPlistPath: "~/Library/LaunchAgents/com.qubit.gateway.plist",
        systemdServiceName: "qubit-gateway",
        windowsTaskName: "Qubit Gateway",
      }),
    ).toEqual([
      "qubit gateway install",
      "qubit gateway",
      "launchctl bootstrap gui/$UID ~/Library/LaunchAgents/com.qubit.gateway.plist",
    ]);
    expect(
      buildPlatformServiceStartHints({
        platform: "linux",
        installCommand: "qubit gateway install",
        startCommand: "qubit gateway",
        launchAgentPlistPath: "~/Library/LaunchAgents/com.qubit.gateway.plist",
        systemdServiceName: "qubit-gateway",
        windowsTaskName: "Qubit Gateway",
      }),
    ).toEqual([
      "qubit gateway install",
      "qubit gateway",
      "systemctl --user start qubit-gateway.service",
    ]);
  });
});
