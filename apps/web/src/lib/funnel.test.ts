// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/firebase/analytics", () => ({ track }));

import { trackFunnelClick, trackSignInOutcome, trackSignInStarted } from "./funnel";

/** Clicks a link the way a person does, without jsdom trying to follow it. */
function click(html: string, type = "click", button = 0) {
  document.body.innerHTML = html;
  const target = document.querySelector("[data-press]") ?? document.querySelector("a")!;
  target.addEventListener(type, (event) => event.preventDefault());
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button }));
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.setItem("forkleaf:analytics", "yes");
  window.history.replaceState(null, "", "/");
  document.addEventListener("click", trackFunnelClick, true);
  document.addEventListener("auxclick", trackFunnelClick, true);
});

afterEach(() => {
  document.removeEventListener("click", trackFunnelClick, true);
  document.removeEventListener("auxclick", trackFunnelClick, true);
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("links that sign in", () => {
  it("leaves nothing behind for somebody who has not agreed to be counted", () => {
    window.localStorage.removeItem("forkleaf:analytics");
    trackSignInStarted("editor");
    expect(track).not.toHaveBeenCalled();
    expect(window.sessionStorage.length).toBe(0);
  });

  it("counts a press on anything inside the button, and says which button", () => {
    click(`<a href="/api/auth/github" data-place="hero"><i data-press></i>Continue</a>`);
    expect(track.mock.calls).toEqual([["github_sign_in_started", { place: "hero" }]]);
  });

  it("does not send where the person was going back to", () => {
    click(`<a href="/api/auth/github?access=all&next=%2Feditor%3Fnote%3Dprivate.md">Go</a>`);
    expect(track.mock.calls).toEqual([["github_sign_in_started", { place: "other" }]]);
  });

  it("leaves out switching account, other links, other sites and the right button", () => {
    click(`<a href="/api/auth/github?switch=1">Switch</a>`);
    click(`<a href="/editor?note=private.md">Editor</a>`);
    click(`<a href="https://example.com/api/auth/github">Elsewhere</a>`);
    click(`<a href="/api/auth/github">Menu</a>`, "auxclick", 2);
    expect(track).not.toHaveBeenCalled();
  });
});

describe("links that download", () => {
  it("counts the build, opened in a new tab or not", () => {
    click(`<a href="/download/mac-arm64">Mac</a>`);
    click(`<a href="/download/windows-x64">Windows</a>`, "auxclick", 1);
    expect(track.mock.calls).toEqual([
      ["desktop_download_clicked", { target: "mac-arm64" }],
      ["desktop_download_clicked", { target: "windows-x64" }],
    ]);
  });

  it("ignores a build that does not exist", () => {
    click(`<a href="/download/private-thing">?</a>`);
    expect(track).not.toHaveBeenCalled();
  });
});

describe("how a sign-in ended", () => {
  it("counts a finished sign-in once, credited to the button that started it", () => {
    trackSignInStarted("hero");
    track.mockClear();
    trackSignInOutcome(true);
    trackSignInOutcome(true);
    expect(track.mock.calls).toEqual([["github_sign_in_completed", { place: "hero" }]]);
  });

  it("does not count somebody who was signed in already", () => {
    trackSignInOutcome(true);
    expect(track).not.toHaveBeenCalled();
  });

  it("counts a cancelled sign-in once, however often the page is reloaded", () => {
    trackSignInStarted("hero");
    track.mockClear();
    window.history.replaceState(null, "", "/?error=access_denied");
    trackSignInOutcome(false);
    trackSignInOutcome(false);
    expect(track.mock.calls).toEqual([
      ["github_sign_in_failed", { place: "hero", reason: "access_denied" }],
    ]);
  });

  it("never repeats an error it does not know", () => {
    trackSignInStarted("hero");
    track.mockClear();
    window.history.replaceState(null, "", "/?error=private-text");
    trackSignInOutcome(false);
    expect(track).not.toHaveBeenCalled();
  });

  it("waits for somebody who came back without finishing, but not for ever", () => {
    vi.useFakeTimers();
    trackSignInStarted("hero");
    track.mockClear();
    trackSignInOutcome(false);
    vi.advanceTimersByTime(31 * 60 * 1000);
    trackSignInOutcome(true);
    expect(track).not.toHaveBeenCalled();
  });

  it("does not stop a sign-in when storage is blocked", () => {
    const blocked = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => trackSignInStarted("hero")).not.toThrow();
    expect(track).toHaveBeenCalledOnce();
    blocked.mockRestore();
  });
});
