// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { WysiwygEditor, markdownOf } from "./WysiwygEditor";
import { runRichAction } from "./insert-actions";

afterEach(cleanup);

it.each(["table", "divider", "deck", "diagram", "equation", "decision", "flashcard", "break"])(
  "adds a %s without taking the selected words away",
  async (id) => {
    let editor: Editor | null = null;
    render(
      <WysiwygEditor
        value="Green tea likes water."
        onChange={vi.fn()}
        onReady={(instance) => (editor = instance)}
      />,
    );
    await waitFor(() => expect(editor).not.toBeNull(), { timeout: 4000 });
    editor!.commands.setTextSelection({ from: 1, to: 10 });
    runRichAction(editor!, id);
    const text = markdownOf(editor!);
    if (id === "break") expect(text).toMatch(/^Green tea\s/);
    else expect(text.split("\n")[0]).toBe("Green tea likes water.");
    // An empty card has nothing to write down yet.
    if (id !== "flashcard") expect(text.trim()).not.toBe("Green tea likes water.");
    expect(text.replace(/\s+/g, " ")).toContain("likes water.");
  },
);
