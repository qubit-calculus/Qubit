import { describe, expect, it } from "vitest";
import { shortenText } from "./text-format.js";

describe("shortenText", () => {
  it("returns original text when it fits", () => {
    expect(shortenText("qubit", 16)).toBe("qubit");
  });

  it("truncates and appends ellipsis when over limit", () => {
    expect(shortenText("qubit-status-output", 10)).toBe("qubit-…");
  });

  it("counts multi-byte characters correctly", () => {
    expect(shortenText("hello🙂world", 7)).toBe("hello🙂…");
  });
});
