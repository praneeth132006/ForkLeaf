// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { AWAY_AFTER_MS, AWAY_FACTOR } from "@/lib/attention";
import {
  LIVE_ASK_MS,
  LIVE_HIDDEN_MS,
  LIVE_QUIET_MS,
  latestVersion,
  useLiveActivity,
} from "./useLiveActivity";

let visibility: DocumentVisibilityState = "visible";
const answer = vi.fn<(url: string) => Promise<Response>>();
const news = (version: number, entries: unknown[] = []) =>
  Promise.resolve(Response.json({ version, entries }));
const asked = () => answer.mock.calls.map(([url]) => url);

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const show = async (state: DocumentVisibilityState) => {
  visibility = state;
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
  visibility = "visible";
  answer.mockReset().mockImplementation(() => news(3));
  vi.stubGlobal("fetch", (url: string) => answer(url));
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const target = { owner: "me", repo: "notes" };
const entry = (v: number, n = 12) => ({
  v,
  n,
  kind: "comment",
  title: "t",
  by: "ada",
  at: "",
  note: null,
  excerpt: "hi",
});

describe("useLiveActivity", () => {
  it("is live once the server has answered", async () => {
    const { result } = renderHook(() => useLiveActivity(target));
    expect(result.current.status).toBe("connecting");
    await wait(0);
    expect(asked()).toEqual(["/api/gh/live?owner=me&repo=notes"]);
    expect(result.current.status).toBe("live");
  });

  it("collects what happens, asking from the last thing it heard", async () => {
    const { result } = renderHook(() => useLiveActivity(target));
    await wait(0);
    answer.mockImplementationOnce(() => news(5, [entry(4), entry(5, 13)]));
    await wait(LIVE_ASK_MS);
    expect(result.current.entries.map((e) => e.v)).toEqual([4, 5]);
    await wait(LIVE_ASK_MS);
    expect(asked().slice(1)).toEqual([
      "/api/gh/live?owner=me&repo=notes&since=3",
      "/api/gh/live?owner=me&repo=notes&since=5",
    ]);
  });

  it("does nothing without a repository", async () => {
    const { result } = renderHook(() => useLiveActivity(null));
    await wait(LIVE_ASK_MS * 3);
    expect(answer).not.toHaveBeenCalled();
    expect(result.current.status).toBe("off");
  });

  it("asks nothing while the tab is hidden, and at once on return", async () => {
    renderHook(() => useLiveActivity(target));
    await wait(0);
    await show("hidden");
    await wait(LIVE_HIDDEN_MS * 5);
    expect(answer).toHaveBeenCalledTimes(1);
    await show("visible");
    expect(asked()[1]).toBe("/api/gh/live?owner=me&repo=notes&since=3");
  });

  it("gives up when the server has no webhooks, or refuses", async () => {
    answer.mockImplementation(() => Promise.resolve(new Response(null, { status: 204 })));
    const { result } = renderHook(() => useLiveActivity(target));
    await wait(0);
    expect(result.current.status).toBe("off");

    // Neither time nor coming back to the tab tries again.
    await wait(LIVE_HIDDEN_MS * 5);
    await show("hidden");
    await show("visible");
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it("shows reconnecting after a failure, and recovers", async () => {
    const { result } = renderHook(() => useLiveActivity(target));
    await wait(0);
    answer.mockImplementationOnce(() => Promise.reject(new Error("offline")));
    await wait(LIVE_ASK_MS);
    expect(result.current.status).toBe("connecting");
    await wait(LIVE_HIDDEN_MS);
    expect(result.current.status).toBe("live");
  });

  it("slows down when nothing is being said, and more when nobody is there", async () => {
    renderHook(() => useLiveActivity(target));
    await wait(AWAY_AFTER_MS + LIVE_ASK_MS);
    answer.mockClear();
    await wait(LIVE_QUIET_MS * AWAY_FACTOR * 3);
    expect(answer.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(answer.mock.calls.length).toBeLessThanOrEqual(3);

    answer.mockClear();
    await act(async () => {
      window.dispatchEvent(new Event("keydown"));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it("stops when the page is done with it", async () => {
    const { unmount } = renderHook(() => useLiveActivity(target));
    await wait(0);
    unmount();
    await wait(LIVE_HIDDEN_MS);
    expect(answer).toHaveBeenCalledTimes(1);
  });
});

describe("latestVersion", () => {
  it("finds the newest matching entry", () => {
    const entries = [entry(4, 1), entry(5, 2), entry(6, 1)] as never[];
    expect(latestVersion(entries)).toBe(6);
    expect(latestVersion(entries, (e: { n: number }) => e.n === 2)).toBe(5);
    expect(latestVersion(entries, () => false)).toBe(0);
  });
});

describe("useLiveActivity — for notifications", () => {
  it("keeps asking while the tab is hidden when asked to, once a minute", async () => {
    renderHook(() => useLiveActivity(target, { whileHidden: true }));
    await wait(0);
    await show("hidden");
    await wait(LIVE_HIDDEN_MS * 3);
    expect(answer).toHaveBeenCalledTimes(4);
  });
});
