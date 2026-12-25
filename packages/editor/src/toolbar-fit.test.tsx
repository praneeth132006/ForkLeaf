// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EditorToolbar, type ToolbarSurface } from "./EditorToolbar";
import { insertActionsFor } from "./insert-actions";
import { hiddenTools } from "./toolbar-fit";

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
