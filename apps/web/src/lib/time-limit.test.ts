import { describe, expect, it } from "vitest";
import { runCheck } from "./notebook-check";
import { TimeLimitError, timeAllowance, withTimeLimit } from "./time-limit";

const forever = () => {
  for (;;);
};

describe("withTimeLimit", () => {
  it("hands back the answer, or the error, of work that finishes", () => {
    const answer = { a: 1 };
    expect(withTimeLimit(1000, () => answer)).toBe(answer);
    const broken = new Error("broken");
    expect(() =>
      withTimeLimit(1000, () => {
        throw broken;
      }),
    ).toThrow(broken);
  });

  it("stops work that never would", () => {
    expect(() => withTimeLimit(50, forever)).toThrow(TimeLimitError);
  });

  it("stops the notebook check on a note written to stall it", () => {
    const note = { path: "a.md", content: "![[".repeat(170_000) };
    const started = performance.now();
    expect(() => withTimeLimit(300, () => runCheck([note], ["a.md"]))).toThrow(TimeLimitError);
    expect(performance.now() - started).toBeLessThan(3000);
  });

  it("shares one allowance between several pieces of work", () => {
    const limited = timeAllowance(60);
    expect(limited(() => "quick")).toBe("quick");
    expect(() => limited(forever)).toThrow(TimeLimitError);
    // Nothing is left, so the next is not even started.
    expect(() => limited(() => "late")).toThrow(TimeLimitError);
  });
});
