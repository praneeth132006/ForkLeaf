// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AWAY_AFTER_MS, AWAY_FACTOR, isAway, onReturn, paced } from "./attention";

const stops: (() => void)[] = [];
const watch = (callback: () => void) => {
  const stop = onReturn(callback);
  stops.push(stop);
  return stop;
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.useRealTimers();
});

describe("attention", () => {
  it("slows timers once nobody has touched the page for a while", () => {
    watch(() => {});
    expect(paced(1000)).toBe(1000);
    vi.advanceTimersByTime(AWAY_AFTER_MS);
    expect(isAway()).toBe(true);
    expect(paced(1000)).toBe(1000 * AWAY_FACTOR);
  });

  it("says so, once, when somebody comes back", () => {
    const back = vi.fn();
    watch(back);
    window.dispatchEvent(new Event("keydown"));
    expect(back).not.toHaveBeenCalled();

    vi.advanceTimersByTime(AWAY_AFTER_MS);
    window.dispatchEvent(new Event("pointermove"));
    window.dispatchEvent(new Event("pointermove"));
    expect(back).toHaveBeenCalledTimes(1);
    expect(isAway()).toBe(false);
  });

  it("stops listening when nothing is waiting", () => {
    const back = vi.fn();
    watch(back)();
    vi.advanceTimersByTime(AWAY_AFTER_MS);
    window.dispatchEvent(new Event("keydown"));
    expect(back).not.toHaveBeenCalled();
    expect(isAway()).toBe(false);
  });
});
