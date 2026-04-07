import { describe, expect, it } from "vitest";
import {
  resolveLegacyAuthChoiceAliasesForCli,
  formatDeprecatedNonInteractiveAuthChoiceError,
  normalizeLegacyOnboardAuthChoice,
  resolveDeprecatedAuthChoiceReplacement,
} from "./auth-choice-legacy.js";

describe("auth choice legacy aliases", () => {
  it("maps qubit-cli to the new anthropic cli choice", () => {
    expect(normalizeLegacyOnboardAuthChoice("qubit-cli")).toBe("anthropic-cli");
    expect(resolveDeprecatedAuthChoiceReplacement("qubit-cli")).toEqual({
      normalized: "anthropic-cli",
      message: 'Auth choice "qubit-cli" is deprecated; using Anthropic Claude CLI setup instead.',
    });
    expect(formatDeprecatedNonInteractiveAuthChoiceError("qubit-cli")).toBe(
      'Auth choice "qubit-cli" is deprecated.\nUse "--auth-choice anthropic-cli".',
    );
  });

  it("sources deprecated cli aliases from plugin manifests", () => {
    expect(resolveLegacyAuthChoiceAliasesForCli()).toEqual(["qubit-cli", "codex-cli"]);
  });
});
