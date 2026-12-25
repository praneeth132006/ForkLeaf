// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { HidePartsDialog } from "./HidePartsDialog";

afterEach(cleanup);

const open = (content: string) => {
  const onSave = vi.fn();
  render(
    <HidePartsDialog content={content} resolve={(src) => src} onSave={onSave} onClose={() => {}} />,
  );
  return onSave;
};

it("adds a box, moves it with the keyboard, and saves it once it has a name", () => {
  const onSave = open("![Hand](hand.png)\n");
  fireEvent.click(screen.getByRole("button", { name: "Add a box" }));
  const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  fireEvent.keyDown(screen.getByRole("button", { name: "Box 1" }), { key: "ArrowLeft" });
  fireEvent.keyDown(screen.getByRole("button", { name: "Box 1" }), {
    key: "ArrowDown",
    shiftKey: true,
  });
  fireEvent.change(screen.getByLabelText("What is under box 1"), { target: { value: "Thumb" } });
  fireEvent.click(save);
  expect(onSave.mock.calls[0]![0]).toContain("Thumb | 39 45 20 11");
});

it("draws a box by dragging, and takes a click for nothing", () => {
  open("![Hand](hand.png)\n");
  const frame = screen.getByTestId("picture-frame");
  frame.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect;
  const pointer = (type: string, clientX: number, clientY: number) =>
    fireEvent(frame, new MouseEvent(type, { bubbles: true, button: 0, clientX, clientY }));
  pointer("pointerdown", 20, 10);
  pointer("pointerup", 20, 10);
  expect(screen.queryByRole("button", { name: "Box 1" })).toBeNull();
  pointer("pointerdown", 100, 50);
  pointer("pointermove", 20, 10);
  pointer("pointerup", 20, 10);
  expect(screen.getByRole("button", { name: "Box 1" }).style.width).toBe("40%");
});

it("says what to do when the note has no picture", () => {
  open("Only words.");
  expect(screen.getByText(/no picture yet/)).toBeTruthy();
});
