// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EditorToolbar, type ToolbarSurface } from "./EditorToolbar";
import { insertActionsFor } from "./insert-actions";
import { COMFORTABLE_WIDTH, hiddenTools } from "./toolbar-fit";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const surface = (toggleMark = vi.fn()): ToolbarSurface => ({
  kind: "rich",
  isMarkActive: () => false,
  toggleMark,
  blockStyle: "paragraph",
  setBlockStyle: () => {},
  isListActive: () => false,
  undo: () => {},
  redo: () => {},
  canUndo: true,
  canRedo: true,
  indent: () => {},
  outdent: () => {},
  clearFormatting: () => {},
  table: null,
});

describe("hiddenTools", () => {
  it("hides nothing when there is room or the width is not known", () => {
    expect(hiddenTools(1000).size).toBe(0);
    expect(hiddenTools(0).size).toBe(0);
  });

  it("drops the least used first and never undo, bold or the to-do list", () => {
    expect([...hiddenTools(845)]).toEqual(["clear", "divider"]);
    const phone = hiddenTools(300);
    expect(phone.has("link")).toBe(true);
    for (const id of ["undo", "bold", "italic", "task"]) expect(phone.has(id)).toBe(false);
  });
});

describe("the bar with all the room it wants", () => {
  it("shows the writing tools, keeps the rest in More, and ends with what the app adds", () => {
    const shown = hiddenTools(COMFORTABLE_WIDTH);
    for (const id of ["link", "image", "table", "ordered", "underline"])
      expect(shown.has(id)).toBe(false);
    expect(shown.has("diagram")).toBe(true);

    render(
      <EditorToolbar
        actions={insertActionsFor("rich")}
        onRun={() => {}}
        surface={surface()}
        end={<button type="button">Source</button>}
      />,
    );
    const bar = screen.getByRole("toolbar", { name: "Formatting" });
    expect(bar.contains(screen.getByLabelText("Table"))).toBe(true);
    expect(screen.queryByLabelText("Diagram")).toBeNull();
    // Beside the toolbar, not in it: the arrow keys there belong to its tools.
    expect(bar.contains(screen.getByText("Source"))).toBe(false);
  });
});

describe("a narrow toolbar", () => {
  it("offers in More what the bar has no room for", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(320);
    const toggleMark = vi.fn();
    render(
      <EditorToolbar
        actions={insertActionsFor("rich")}
        onRun={() => {}}
        surface={surface(toggleMark)}
      />,
    );
    expect(screen.getByLabelText("Undo")).toBeTruthy();
    expect(screen.queryByLabelText("Highlight")).toBeNull();
    fireEvent.click(screen.getByLabelText("More blocks"));
    fireEvent.change(screen.getByLabelText("Search blocks"), { target: { value: "highl" } });
    fireEvent.click(screen.getByRole("option", { name: /Highlight/ }));
    expect(toggleMark).toHaveBeenCalledWith("highlight");
  });
});

describe("the toolbar from the keyboard", () => {
  it("is one stop for Tab, with the arrows inside it", () => {
    render(<EditorToolbar actions={insertActionsFor("source")} onRun={() => undefined} />);
    const bar = screen.getByRole("toolbar", { name: "Formatting" });
    const controls = [...bar.querySelectorAll<HTMLElement>("button")];
    const stops = () => controls.filter((control) => control.tabIndex === 0);
    expect(stops()).toEqual([controls[0]]);
    controls[0]!.focus();
    fireEvent.keyDown(controls[0]!, { key: "ArrowRight" });
    expect(document.activeElement).toBe(controls[1]);
    expect(stops()).toEqual([controls[1]]);
    fireEvent.keyDown(controls[1]!, { key: "End" });
    expect(document.activeElement).toBe(controls.at(-1));
  });
});
