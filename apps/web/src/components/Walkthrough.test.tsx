// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Walkthrough } from "./Walkthrough";

const steps = [
  { title: "Welcome", body: "Hello" },
  { target: "here", title: "Here", body: "A control" },
  { target: "missing", title: "Missing", body: "Not on this screen" },
  { target: "later", always: true, title: "Later", body: "Not there yet, still told" },
  { target: "last", title: "Last", body: "The end" },
];

beforeEach(() => {
  // jsdom has no layout, so everything would count as off screen.
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(10, 10, 100, 30),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const show = () => {
  const onClose = vi.fn();
  // The editor is on screen before the tour of it starts.
  render(
    <>
      <button data-tour="here">one</button>
      <button data-tour="last">two</button>
    </>,
  );
  render(<Walkthrough steps={steps} onClose={onClose} />);
  return onClose;
};

describe("Walkthrough", () => {
  it("leaves out what is not on screen, and ends after the last step", () => {
    const onClose = show();
    expect(screen.getByText("1 of 4")).toBeTruthy();
    fireEvent.click(screen.getByText("Show me"));
    expect(screen.getByText("Here")).toBeTruthy();
    fireEvent.click(screen.getByText("Next"));
    expect(screen.getByText("Later")).toBeTruthy();
    fireEvent.click(screen.getByText("Next"));
    expect(screen.getByText("Last")).toBeTruthy();
    expect(screen.queryByText("Skip")).toBeNull();
    fireEvent.click(screen.getByText("Start writing"));
    expect(onClose.mock.calls).toEqual([[{ step: 4, steps: 4, finished: true }]]);
  });

  it("stays on the screen when the window changes size", () => {
    show();
    const card = () => screen.getByRole("heading").closest<HTMLElement>(".fixed.rounded-2xl")!;
    const before = parseFloat(card().style.left);
    vi.stubGlobal("innerWidth", 390);
    fireEvent(window, new Event("resize"));
    const left = parseFloat(card().style.left);
    expect(left).toBeLessThan(before);
    expect(left + 330).toBeLessThanOrEqual(390);
    vi.unstubAllGlobals();
  });

  it("works from the keyboard", () => {
    const onClose = show();
    expect(document.activeElement?.textContent).toBe("Show me");
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("Here")).toBeTruthy();
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByText("Welcome")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose.mock.calls).toEqual([[{ step: 1, steps: 4, finished: false }]]);
  });

  it("says where it was skipped", () => {
    const onClose = show();
    fireEvent.click(screen.getByText("Show me"));
    fireEvent.click(screen.getByText("Skip"));
    expect(onClose.mock.calls).toEqual([[{ step: 2, steps: 4, finished: false }]]);
  });
});
