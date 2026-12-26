// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { WysiwygEditor, markdownOf } from "./WysiwygEditor";

afterEach(cleanup);

// jsdom has no layout, so nothing to observe.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

async function mount(markdown: string): Promise<Editor> {
  let editor: Editor | null = null;
  render(
    <WysiwygEditor
      value={markdown}
      onChange={vi.fn()}
      onReady={(instance) => {
        editor = instance;
      }}
    />,
  );
  await waitFor(() => expect(editor).not.toBeNull(), { timeout: 4000 });
  return editor!;
}

/** Opening a diagram and drawing nothing used to leave an empty box behind. */
describe("a diagram nothing was drawn in", () => {
  it("is gone when closed after choosing a type", async () => {
    const editor = await mount("Before");
    editor.commands.insertMermaidBlock();
    fireEvent.click(await screen.findByRole("button", { name: /^Flowchart/ }));
    await waitFor(() => expect(markdownOf(editor)).toContain("flowchart TD"));

    fireEvent.click(await screen.findByRole("button", { name: "Close" }));
    await waitFor(() => expect(markdownOf(editor)).not.toContain("mermaid"));
    expect(markdownOf(editor)).toContain("Before");
  });

  it("offers to draw or remove one already in a note", async () => {
    const editor = await mount("Before\n\n```mermaid\nflowchart TD\n```\n");
    fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
    await waitFor(() => expect(markdownOf(editor)).not.toContain("mermaid"));
  });

  it("keeps a diagram with something in it", async () => {
    const editor = await mount("```mermaid\nflowchart TD\n  A --> B\n```\n");
    fireEvent.click(await screen.findByRole("button", { name: /Edit diagram/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Close" }));
    expect(markdownOf(editor)).toContain("A --> B");
  });
});
