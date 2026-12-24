// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { useAutoLock } from "./useAutoLock";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("locks after the wait, and activity starts the wait again", () => {
  const lock = vi.fn();
  renderHook(() => useAutoLock(true, lock, 1));
  vi.advanceTimersByTime(50_000);
  window.dispatchEvent(new Event("keydown"));
  vi.advanceTimersByTime(50_000);
  expect(lock).not.toHaveBeenCalled();
  vi.advanceTimersByTime(30_000);
  expect(lock).toHaveBeenCalledTimes(1);
});

it("locks on the key press that wakes a sleeping computer", () => {
  const lock = vi.fn();
  renderHook(() => useAutoLock(true, lock, 1));
  vi.setSystemTime(Date.now() + 3_600_000);
  window.dispatchEvent(new Event("keydown"));
  expect(lock).toHaveBeenCalledTimes(1);
});

it("does nothing while no note is unlocked", () => {
  const lock = vi.fn();
  renderHook(() => useAutoLock(false, lock, 1));
  vi.advanceTimersByTime(600_000);
  expect(lock).not.toHaveBeenCalled();
});
