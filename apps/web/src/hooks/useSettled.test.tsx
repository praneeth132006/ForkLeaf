// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LONG_NOTE, useSettled } from "./useSettled";

const long = "x".repeat(LONG_NOTE);
const show = (content: string, path = "a.md") =>
  renderHook(({ note }) => useSettled(note).content, {
    initialProps: { note: { path, content } },
  });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useSettled", () => {
  it("follows a short note at once", () => {
    const view = show("one");
    view.rerender({ note: { path: "a.md", content: "two" } });
    expect(view.result.current).toBe("two");
  });

  it("waits for a pause in a long one", () => {
    const view = show(long);
    view.rerender({ note: { path: "a.md", content: `${long}1` } });
    act(() => void vi.advanceTimersByTime(300));
    view.rerender({ note: { path: "a.md", content: `${long}12` } });
    act(() => void vi.advanceTimersByTime(300));
    expect(view.result.current).toBe(long);
    act(() => void vi.advanceTimersByTime(100));
    expect(view.result.current).toBe(`${long}12`);
  });

  it("never shows one note's text for another", () => {
    const view = show(long);
    view.rerender({ note: { path: "b.md", content: `${long}b` } });
    expect(view.result.current).toBe(`${long}b`);
  });
});
