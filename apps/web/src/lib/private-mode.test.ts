// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { analyticsAllowed, chooseAnalytics } from "./analytics-consent";
import { DEFAULT_SETTINGS, listModels, streamChat } from "./assistant";
import { privateMode, setPrivateMode } from "./private-mode";

afterEach(() => window.localStorage.clear());

it("stops counting and AI while it is on, and gives both back after", async () => {
  chooseAnalytics("yes");
  expect(analyticsAllowed()).toBe(true);
  setPrivateMode(true);
  expect(privateMode()).toBe(true);
  expect(analyticsAllowed()).toBe(false);

  const fetchImpl = vi.fn();
  const record = vi.fn();
  await expect(
    streamChat({
      settings: DEFAULT_SETTINGS,
      key: "k",
      note: null,
      messages: [{ role: "user", text: "hi" }],
      onDelta: () => {},
      fetchImpl,
      record,
    } as never),
  ).rejects.toThrow(/Private mode/);
  expect(await listModels({ settings: DEFAULT_SETTINGS, key: "k", fetchImpl } as never)).toEqual(
    [],
  );
  expect(fetchImpl).not.toHaveBeenCalled();
  expect(record).not.toHaveBeenCalled();

  setPrivateMode(false);
  expect(analyticsAllowed()).toBe(true);
});
