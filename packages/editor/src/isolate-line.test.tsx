// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { WysiwygEditor, markdownOf } from "./WysiwygEditor";
import { isolateCurrentLine } from "./isolate-line";

afterEach(cleanup);

/**
 * Isolating a line before a block command runs.
 *
 * Enter here makes a hard break, so "three lines" is one paragraph. Block
 * commands act on a node, so running one from the slash menu on the last line
 * rewrote the whole paragraph: `/h1` at the bottom of a five-line paragraph
 * turned all five into one heading, and there was no undo-shaped way to explain
 * that to somebody who had pointed at a single line.
 *
 * These mount the real editor rather than a stub, because the thing under test
 * is a ProseMirror transaction against a real schema.
 */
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

/** Puts the caret at the end of the line containing `text`. */
function caretAtEndOf(editor: Editor, text: string) {
  let found = -1;
  editor.state.doc.descendants((node, pos) => {
    if (node.isText && node.text === text && found === -1) found = pos + text.length;
  });
  expect(found).toBeGreaterThan(-1);
  editor.commands.setTextSelection(found);
}

/** Selects exactly `text`, the way dragging across it with the mouse would. */
function selectText(editor: Editor, text: string) {
  let found = -1;
  editor.state.doc.descendants((node, pos) => {
    const index = node.isText ? (node.text ?? "").indexOf(text) : -1;
    if (index !== -1 && found === -1) found = pos + index;
  });
  expect(found).toBeGreaterThan(-1);
  editor.commands.setTextSelection({ from: found, to: found + text.length });
}

describe("isolateCurrentLine", () => {
  it("splits the last line of a multi-line paragraph out on its own", async () => {
    const editor = await mount("alpha\nbravo\ncharlie");
    caretAtEndOf(editor, "charlie");

    expect(isolateCurrentLine(editor)).toBe(true);
    // The block the caret is in is now just that line.
    expect(editor.state.selection.$from.parent.textContent).toBe("charlie");
  });

  it("splits a middle line away from both its neighbours", async () => {
    const editor = await mount("alpha\nbravo\ncharlie");
    caretAtEndOf(editor, "bravo");

    expect(isolateCurrentLine(editor)).toBe(true);
    expect(editor.state.selection.$from.parent.textContent).toBe("bravo");
  });

  it("splits the first line away from what follows it", async () => {
    const editor = await mount("alpha\nbravo");
    caretAtEndOf(editor, "alpha");

    expect(isolateCurrentLine(editor)).toBe(true);
    expect(editor.state.selection.$from.parent.textContent).toBe("alpha");
  });

  it("does nothing to a paragraph that is already one line", async () => {
    const editor = await mount("alpha");
    caretAtEndOf(editor, "alpha");

    expect(isolateCurrentLine(editor)).toBe(false);
  });

  // The whole point: what the writer sees on the page is unchanged. Only the
  // shape of the document underneath it moved, so the command that runs next
  // has a single line to act on.
  it("does not change the markdown it produces", async () => {
    const editor = await mount("alpha\nbravo\ncharlie");
    caretAtEndOf(editor, "bravo");
    isolateCurrentLine(editor);

    expect(markdownOf(editor)).toBe("alpha\n\nbravo\n\ncharlie");
  });

  /**
   * The same bug, reached through the toolbar rather than the slash menu: a
   * line highlighted with the mouse and then given a heading took the line
   * above it — a link, in the report where this was found — along with it.
   */
  it("isolates the lines a selection covers, not just the caret's line", async () => {
    const editor = await mount("OneNote: https://onenote.example\nFor screen shots\nGreenShot");
    selectText(editor, "For screen shots");

    expect(isolateCurrentLine(editor)).toBe(true);
    expect(editor.state.selection.$from.parent.textContent).toBe("For screen shots");
    // And the selection still covers exactly the words that were highlighted.
    const { from, to } = editor.state.selection;
    expect(editor.state.doc.textBetween(from, to)).toBe("For screen shots");
  });

  it("makes a heading of the selected line alone", async () => {
    const editor = await mount("OneNote: link\nFor screen shots\nGreenShot");
    selectText(editor, "For screen shots");

    isolateCurrentLine(editor);
    editor.chain().focus().toggleHeading({ level: 3 }).run();

    expect(markdownOf(editor)).toBe("OneNote: link\n\n### For screen shots\n\nGreenShot");
  });

  it("keeps a selection that already spans whole blocks working", async () => {
    const editor = await mount("alpha\n\nbravo");
    editor.commands.selectAll();

    // Nothing to isolate: both blocks are already one line each.
    expect(isolateCurrentLine(editor)).toBe(false);
  });

  it("leaves only the isolated line as a heading, not the lines above it", async () => {
    const editor = await mount("alpha\nbravo\ncharlie");
    caretAtEndOf(editor, "charlie");

    isolateCurrentLine(editor);
    editor.chain().focus().toggleHeading({ level: 1 }).run();

    // The reported bug: this used to be "# alpha\nbravo\ncharlie" — every line
    // in the paragraph swallowed by the heading. Only "charlie" needed its own
    // block, so "alpha" and "bravo" rightly stay one paragraph.
    expect(markdownOf(editor)).toBe("alpha\nbravo\n\n# charlie");
  });
});

/**
 * Picking a block from the `/` menu on a line with nothing else on it.
 *
 * Once the `/h2` is taken out the line is empty, so the caret sits exactly
 * where the paragraph is about to be split — and it used to come out on the
 * wrong side, making a heading of the text underneath.
 */
describe("a slash command on a blank line", () => {
  /** One paragraph made of these lines, with the caret on line `caret`. */
  async function pick(lines: string[], caret: number, query: string): Promise<Editor> {
    const editor = await mount("");
    act(() => {
      editor.commands.setContent({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: lines.flatMap((line, index) => [
              ...(index > 0 ? [{ type: "hardBreak" }] : []),
              ...(line ? [{ type: "text", text: line }] : []),
            ]),
          },
        ],
      });
      const before = lines.slice(0, caret).reduce((sum, line) => sum + line.length + 1, 0);
      editor.commands.setTextSelection(1 + before);
      editor.commands.insertContent(query);
    });
    await waitFor(() => expect(document.querySelector('[aria-selected="true"]')).not.toBeNull());
    act(() => {
      fireEvent.keyDown(document, { key: "Enter" });
    });
    return editor;
  }

  /** The blocks of the note that hold something, or that the caret is in. */
  function blocks(editor: Editor): string[] {
    const caretBlock = editor.state.selection.$from.node(1);
    const found: string[] = [];
    editor.state.doc.forEach((node) => {
      if (node.textContent === "" && node !== caretBlock) return;
      found.push(`${node.type.name}:${node.textContent}${node === caretBlock ? "|" : ""}`);
    });
    return found;
  }

  it.each([
    ["first", ["", "below"], 0, ["heading:|", "paragraph:below"]],
    ["middle", ["above", "", "below"], 1, ["paragraph:above", "heading:|", "paragraph:below"]],
    ["last", ["above", ""], 1, ["paragraph:above", "heading:|"]],
    ["first of two blank", ["", "", "below"], 0, ["heading:|", "paragraph:below"]],
    ["second of two blank", ["", "", "below"], 1, ["heading:|", "paragraph:below"]],
  ])("makes a heading of the %s line and nothing else", async (_name, lines, caret, expected) => {
    const editor = await pick(lines, caret, "/h2");
    expect(blocks(editor)).toEqual(expected);
  });

  it.each([
    ["/bullet", "bulletList"],
    ["/ordered", "orderedList"],
    ["/task", "taskList"],
    ["/quote", "blockquote"],
    ["/code", "codeBlock"],
  ])("%s leaves the text around it alone", async (query, type) => {
    const editor = await pick(["above", "", "below"], 1, query);
    expect(blocks(editor)).toEqual(["paragraph:above", `${type}:|`, "paragraph:below"]);
  });
});
