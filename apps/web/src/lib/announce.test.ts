// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { announce, resultsLine } from "./announce";
import { gently } from "./scroll-motion";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("says only the last thing, from one region", () => {
  vi.useFakeTimers();
  announce("1 result", 500);
  announce("2 results", 500);
  const regions = document.querySelectorAll("[data-announcer]");
  expect(regions).toHaveLength(1);
  expect(regions[0]!.textContent).toBe("");
  vi.advanceTimersByTime(500);
  expect(regions[0]!.textContent).toBe("2 results");
});

it("counts results in words", () => {
  expect(resultsLine(0, "tax")).toBe("Nothing matches “tax”.");
  expect(resultsLine(1, "tax")).toBe("1 result for “tax”");
});

it("does not glide for someone who asked for less motion", () => {
  expect(gently()).toBe("smooth");
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  expect(gently()).toBe("auto");
});
