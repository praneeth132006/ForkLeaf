// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NoteBranch } from "./NoteBranch";

afterEach(cleanup);

const neighbours = [
  { path: "Labs/a.md", title: "A", current: false },
  { path: "Labs/b.md", title: "B", current: true },
];
const branch = (content: string, over = {}) => (
  <NoteBranch
    content={content}
    root={null}
    rich={false}
    line={5}
    neighbours={neighbours}
    onGo={() => {}}
    onOpen={() => {}}
    {...over}
  />
);

it("has a commit for each heading, and marks the one the cursor is under", () => {
  const onGo = vi.fn();
  render(branch("# One\n\ntext\n\n## Two\n\n## Three\n", { onGo }));
  expect(screen.getByRole("navigation", { name: "Headings in this note" })).toBeTruthy();
  expect(screen.getAllByRole("button").map((each) => each.textContent)).toEqual([
    "One",
    "Two",
    "Three",
  ]);
  expect(screen.getByRole("button", { name: "Two" }).getAttribute("aria-current")).toBe("location");
  fireEvent.click(screen.getByRole("button", { name: "Three" }));
  expect(onGo).toHaveBeenCalledWith(7);
});

it("shows the folder's notes for a note without headings", () => {
  const onOpen = vi.fn();
  render(branch("Only a line.", { onOpen }));
  expect(screen.getByRole("button", { name: "B" }).getAttribute("aria-current")).toBe("page");
  fireEvent.click(screen.getByRole("button", { name: "A" }));
  expect(onOpen).toHaveBeenCalledWith("Labs/a.md");
});

it("is not drawn when there is nowhere to go", () => {
  const { container } = render(branch("Only a line.", { neighbours: neighbours.slice(1) }));
  expect(container.innerHTML).toBe("");
});
