// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { useIndexView } from "./useIndexView";

const store = new Map<string, string>();
beforeAll(() => {
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, String(value)),
      removeItem: (key: string) => void store.delete(key),
    },
  });
});
afterEach(() => {
  cleanup();
  store.clear();
});

function View() {
  const [view] = useIndexView();
  return <p>{view}</p>;
}

describe("useIndexView", () => {
  it("is a tree until another view is chosen", () => {
    render(<View />);
    expect(screen.getByText("tree")).toBeTruthy();
  });

  it.each(["list", "grid"])("keeps a chosen %s", (view) => {
    store.set("forkleaf-dashboard-view", view);
    render(<View />);
    expect(screen.getByText(view)).toBeTruthy();
  });
});
