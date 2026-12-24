// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@forkleaf/editor", () => ({
  Preview: ({ markdown }: { markdown: string }) => <div data-testid="preview">{markdown}</div>,
}));

const { RecentlyDeletedDialog } = await import("./RecentlyDeletedDialog");
afterEach(cleanup);

const ITEM = { id: "1", path: "ideas/gone.md", deletedAt: new Date().toISOString() };

function open() {
  let items = [ITEM];
  const props = {
    onClose: vi.fn(),
    load: vi.fn(async () => items),
    read: vi.fn(async () => ({ ...ITEM, raw: "# Gone", assets: [] })),
    onRestore: vi.fn(async () => {
      items = [];
      return ["ideas/gone.md"];
    }),
    onForget: vi.fn(async () => {
      items = [];
    }),
    onOpenNote: vi.fn(),
  };
  render(<RecentlyDeletedDialog {...props} />);
  return props;
}

describe("RecentlyDeletedDialog", () => {
  it("shows a note before it is brought back, then offers to open it", async () => {
    const props = open();
    fireEvent.click(await screen.findByRole("button", { name: "ideas/gone.md" }));
    expect((await screen.findByTestId("preview")).textContent).toBe("# Gone");

    fireEvent.click(screen.getByRole("button", { name: "Bring back ideas/gone.md" }));
    fireEvent.click(await screen.findByRole("button", { name: "Open ideas/gone.md" }));
    expect(props.onRestore).toHaveBeenCalledWith(["1"]);
    expect(props.onOpenNote).toHaveBeenCalledWith("ideas/gone.md");
  });

  it("asks twice before deleting for good", async () => {
    const props = open();
    fireEvent.click(await screen.findByRole("button", { name: "Delete ideas/gone.md for good" }));
    expect(props.onForget).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Really delete ideas/gone.md for good" }));
    await waitFor(() => expect(props.onForget).toHaveBeenCalledWith(["1"]));
  });
});
