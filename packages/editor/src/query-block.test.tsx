// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { WysiwygEditor } from "./WysiwygEditor";

afterEach(cleanup);

const NOTE = '```dataview\nTABLE status FROM "work"\n```';

it("answers a dataview block under its code, and leaves the note alone", async () => {
  const onChange = vi.fn();
  const open = vi.fn();
  const run = vi.fn(async () => ({
    columns: ["status"],
    rows: [{ path: "work/a.md", title: "Plan A", cells: ["active"] }],
    total: 1,
  }));
  render(<WysiwygEditor value={NOTE} onChange={onChange} query={{ run, open }} />);
  fireEvent.click(await screen.findByRole("button", { name: "Plan A" }, { timeout: 4000 }));
  expect(run).toHaveBeenCalledWith('TABLE status FROM "work"');
  expect(open).toHaveBeenCalledWith("work/a.md");
  expect(screen.getByText("1 found")).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();
});

it("says what it could not read", async () => {
  const run = async () => {
    throw new Error("GROUP BY is not supported here.");
  };
  render(<WysiwygEditor value={NOTE} onChange={vi.fn()} query={{ run, open: vi.fn() }} />);
  expect(
    await screen.findByText("GROUP BY is not supported here.", {}, { timeout: 4000 }),
  ).toBeTruthy();
});
