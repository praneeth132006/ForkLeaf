// @vitest-environment jsdom
import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ path: "/editor", search: "note=private.md" }));
const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => state.path,
  useSearchParams: () => new URLSearchParams(state.search),
}));
vi.mock("@/lib/firebase/analytics", () => ({ track }));
vi.mock("@/lib/posthog", () => ({ postHogConsentChanged: vi.fn(), postHogIdentify: vi.fn() }));
import { chooseAnalytics } from "@/lib/analytics-consent";
import { Analytics } from "./Analytics";
import { AnalyticsSetting } from "./AnalyticsConsent";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("counts routes once under StrictMode and ignores private note navigation", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }));
  chooseAnalytics("yes");
  const view = render(
    <StrictMode>
      <Analytics />
    </StrictMode>,
  );
  await waitFor(() => expect(track).toHaveBeenCalledTimes(1));
  expect(track).toHaveBeenLastCalledWith("page_view", {
    page_path: "/editor",
    page_query: undefined,
  });
  state.search = "note=another-private.md&ws=private";
  view.rerender(
    <StrictMode>
      <Analytics />
    </StrictMode>,
  );
  expect(track).toHaveBeenCalledTimes(1);
  state.path = "/docs";
  view.rerender(
    <StrictMode>
      <Analytics />
    </StrictMode>,
  );
  expect(track).toHaveBeenCalledTimes(2);
  state.path = "/editor";
  view.rerender(
    <StrictMode>
      <Analytics />
    </StrictMode>,
  );
  expect(track).toHaveBeenCalledTimes(3);
  expect(JSON.stringify(track.mock.calls)).not.toContain("private");
});

it("counts nothing until the visitor agrees, and stops when they change their mind", async () => {
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
  const fetched = vi.fn().mockResolvedValue({ ok: false });
  vi.stubGlobal("fetch", fetched);
  render(
    <>
      <Analytics />
      <AnalyticsSetting />
    </>,
  );
  expect(track).not.toHaveBeenCalled();
  expect(fetched).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Yes, that’s fine" }));
  await waitFor(() => expect(track).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("region", { name: "Usage statistics" })).toBeNull();

  window.localStorage.setItem("ph_abc_posthog", "{}");
  document.cookie = "_ga=1; path=/";
  fireEvent.click(screen.getByRole("checkbox"));
  expect(window.localStorage.getItem("ph_abc_posthog")).toBeNull();
  expect(document.cookie).not.toContain("_ga");

  state.path = "/somewhere-else";
  act(() => window.dispatchEvent(new Event("storage")));
  expect(track).toHaveBeenCalledTimes(1);
});

it("takes Do Not Track as a no and does not ask", () => {
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
  vi.stubGlobal("navigator", Object.create(navigator, { doNotTrack: { value: "1" } }));
  window.localStorage.setItem("forkleaf:analytics", "yes");
  render(<Analytics />);
  expect(screen.queryByRole("region", { name: "Usage statistics" })).toBeNull();
  expect(track).not.toHaveBeenCalled();
});
