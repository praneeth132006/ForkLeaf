// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { MarkdownEditor } from "./MarkdownEditor";
import { WysiwygEditor, markdownOf } from "./WysiwygEditor";

afterEach(cleanup);

async function mount(markdown: string): Promise<Editor> {
  let editor: Editor | null = null;
  render(<WysiwygEditor value={markdown} onChange={vi.fn()} onReady={(i) => (editor = i)} />);
  await waitFor(() => expect(editor).not.toBeNull(), { timeout: 4000 });
  return editor!;
}

describe("underlining in rich text", () => {
  it("writes an underline to the file, and takes it off again", async () => {
    const editor = await mount("plain words");
    editor.commands.selectAll();
    editor.commands.toggleUnderline();
    expect(markdownOf(editor)).toBe("<u>plain words</u>");

    editor.commands.toggleUnderline();
    expect(markdownOf(editor)).toBe("plain words");
  });

  it.each([
    "a <u>b</u> c",
    "<u>Build a **Caido Workflow** that</u>",
    "<u>one\ntwo</u> three",
    "<u>a</u> and <u>b</u>",
    "`<u>` opens and `</u>` closes",
  ])("opens and saves %j unchanged", async (markdown) => {
    expect(markdownOf(await mount(markdown))).toBe(markdown);
  });

  it("keeps a closing tag inside a code span as code", async () => {
    // Code carries no other marks, so the underline is written either side.
    const editor = await mount("<u>a `</u>` b</u>");
    expect(markdownOf(editor)).toBe("<u>a</u> `</u>` <u>b</u>");
  });

  it("does not let other HTML in with it", async () => {
    const editor = await mount('<u onclick="alert(1)">x</u> <u>never closed');
    expect(editor.getHTML()).not.toContain("<u");
  });
});

describe("the toolbar's underline button", () => {
  it("removes an underline that was already there", async () => {
    let value = "<u>pasted words</u>";
    render(<MarkdownEditor value={value} onChange={(next) => (value = next)} mode="wysiwyg" />);

    const text = await screen.findByText("pasted words");
    const { editor } = text.closest(".ProseMirror") as unknown as { editor: Editor };
    editor.commands.selectAll();

    const button = screen.getAllByRole("button", { name: /^Underline/ })[0]!;
    await waitFor(() => expect(button.getAttribute("aria-pressed")).toBe("true"));
    fireEvent.click(button);

    await waitFor(() => expect(value.trim()).toBe("pasted words"));
  });
});
