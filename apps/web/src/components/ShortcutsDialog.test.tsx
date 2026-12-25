// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ShortcutsDialog } from "./ShortcutsDialog";

afterEach(cleanup);

it("gives a command the keys pressed, and refuses the browser's own", () => {
  const onChange = vi.fn();
  const commands = [
    { id: "today", label: "Open today's note" },
    { id: "exam", label: "Take an exam" },
  ];
  const shortcuts = [{ keys: "mod+alt+E", command: "exam" }];
  render(<ShortcutsDialog {...{ commands, shortcuts, onChange }} onClose={() => {}} />);
  fireEvent.change(screen.getByLabelText("Command"), { target: { value: "today" } });
  const keys = screen.getByLabelText("Keys");
  fireEvent.keyDown(keys, { key: "T", code: "KeyT", ctrlKey: true, shiftKey: true });
  expect(screen.getByRole("alert").textContent).toContain("Your browser uses Ctrl+Shift+T");
  fireEvent.keyDown(keys, { key: "Y", code: "KeyY", ctrlKey: true, shiftKey: true });
  expect(onChange).toHaveBeenLastCalledWith([
    ...shortcuts,
    { keys: "mod+shift+Y", command: "today" },
  ]);
  fireEvent.click(screen.getByRole("button", { name: "Remove Ctrl+Alt+E" }));
  expect(onChange).toHaveBeenLastCalledWith([]);
});
