import { describe, expect, it } from "vitest";
import type { Workspace } from "@forkleaf/types";
import { isNewcomer, walkthroughSteps } from "./walkthrough";

const NOW = Date.parse("2026-12-24T12:00:00Z");
const today = "2026-12-24T11:00:00Z";
const lastMonth = "2026-11-20T11:00:00Z";
const workspace = (isLocal: boolean, createdAt: string) => ({ isLocal, createdAt }) as Workspace;

describe("isNewcomer", () => {
  it("is anybody with nothing older than today", () => {
    expect(isNewcomer([], [], NOW)).toBe(true);
    expect(isNewcomer([workspace(false, today)], [{ updatedAt: today }], NOW)).toBe(true);
  });

  it("is not somebody whose repository or notes were here before", () => {
    expect(isNewcomer([workspace(false, lastMonth)], [], NOW)).toBe(false);
    expect(isNewcomer([workspace(true, today)], [{ updatedAt: lastMonth }], NOW)).toBe(false);
  });
});

it("does not tell a phone to right-click or press ⌘", () => {
  const words = walkthroughSteps({ local: true, touch: true })
    .map((step) => step.body)
    .join(" ");
  expect(words).not.toMatch(/Right-click|⌘|Ctrl/);
});
