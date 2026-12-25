import { describe, expect, it } from "vitest";
import { pastedProperties } from "./paste-properties";

describe("pastedProperties", () => {
  const whole = "---\ntitle: Plan\ntags: [a, b]\n---\n\n# Plan\n";

  it("takes them from a note pasted at the top", () => {
    expect(pastedProperties(whole, "")).toEqual({
      found: { title: "Plan", tags: ["a", "b"] },
      body: "# Plan\n",
    });
    expect(pastedProperties(whole, "# Untitled\n\n")).not.toBeNull();
  });

  it("leaves the same lines alone further down, and rules that are only rules", () => {
    expect(pastedProperties(whole, "Some text\n")).toBeNull();
    expect(pastedProperties("---\njust words\n---\n", "")).toBeNull();
  });
});
