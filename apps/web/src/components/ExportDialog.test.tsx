// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Note } from "@forkleaf/types";
import { ExportDialog } from "./ExportDialog";

const show = () =>
  render(
    <ExportDialog
      note={
        { path: "list.md", content: "# List\n\n- [x] milk", frontmatter: {} } as unknown as Note
      }
      workspace={null}
      assetUrls={{}}
      loadAllNotes={async () => []}
      onClose={() => undefined}
    />,
  );

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, "share");
});

it("sends the note's words to another app where the browser can", () => {
  const share = vi.fn(async () => undefined);
  Object.defineProperty(navigator, "share", { value: share, configurable: true });
  show();
  fireEvent.click(screen.getByRole("button", { name: "Share as text…" }));
  expect(share).toHaveBeenCalledWith({ title: "List", text: "List\n\n☑ milk" });
});

it("does not offer it where the browser cannot", () => {
  show();
  expect(screen.queryByRole("button", { name: "Share as text…" })).toBeNull();
});
