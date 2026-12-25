import { describe, expect, it } from "vitest";
import { readSlashState } from "./SlashCommands";
import type { Editor } from "@tiptap/core";

/**
 * When the `/` menu opens is a question with a wrong answer in both
 * directions: too eager and it fires inside every URL someone pastes, too shy
 * and the feature the placeholder text advertises does not appear.
 *
 * `readSlashState` holds those rules, and this exercises them against a fake
 * selection rather than a real ProseMirror document — the rules are about text
 * before the caret, and nothing else in the editor participates.
 */

/**
 * The slice of Tiptap's editor that `readSlashState` actually reads.
 *
 * `textBefore` is what `textBetween` returns, so a test writes the leaf
 * placeholder the production call asks for. Hard breaks arrive as "\n".
 */
function fakeEditor(textBefore: string, options: { empty?: boolean; blockStart?: number } = {}) {
  const { empty = true, blockStart = 1 } = options;

  return {
    state: {
      selection: {
        empty,
        $from: {
          parent: { textBetween: () => textBefore },
          parentOffset: textBefore.length,
          start: () => blockStart,
        },
      },
    },
  } as unknown as Editor;
}

describe("readSlashState", () => {
  it("opens on a slash at the start of a block", () => {
    expect(readSlashState(fakeEditor("/"))).toMatchObject({ active: true, query: "" });
  });

  it("captures what has been typed after the slash", () => {
    expect(readSlashState(fakeEditor("/diag"))).toMatchObject({ active: true, query: "diag" });
  });

  it("takes a name of up to three words, and stops at prose", () => {
    expect(readSlashState(fakeEditor("/numbered list"))).toMatchObject({
      active: true,
      query: "numbered list",
    });
    expect(readSlashState(fakeEditor("/ or")).active).toBe(false);
    expect(readSlashState(fakeEditor("/table ")).active).toBe(false);
    expect(readSlashState(fakeEditor("/one two three four")).active).toBe(false);
  });

  it("opens after a space, so a slash mid-sentence still works", () => {
    expect(readSlashState(fakeEditor("see /tab"))).toMatchObject({ active: true, query: "tab" });
  });

  it("stays shut inside a URL, where a slash means a path separator", () => {
    expect(readSlashState(fakeEditor("https://example.com/docs")).active).toBe(false);
  });

  it("stays shut mid-word", () => {
    expect(readSlashState(fakeEditor("and/or")).active).toBe(false);
  });

  it("closes when a sentence follows — they moved on to prose", () => {
    expect(readSlashState(fakeEditor("/diagram of the whole thing")).active).toBe(false);
  });

  it("stays shut when there is no slash at all", () => {
    expect(readSlashState(fakeEditor("just writing")).active).toBe(false);
  });

  // Enter in this editor makes a line inside the paragraph rather than a new
  // paragraph, so almost every slash a writer types has a hard break directly
  // before it. Reading that break as a non-space character kept the menu shut
  // everywhere except the first line of a block.
  it("opens on a slash directly after a hard break", () => {
    expect(readSlashState(fakeEditor("first line\n/"))).toMatchObject({
      active: true,
      query: "",
    });
  });

  it("captures the query typed after a slash on a broken line", () => {
    expect(readSlashState(fakeEditor("first line\n/tab"))).toMatchObject({
      active: true,
      query: "tab",
    });
  });

  it("puts `from` on the slash, not on the break before it", () => {
    // "first\n/" — the slash is the seventh character of the block, so at
    // block start 1 it sits at position 7.
    expect(readSlashState(fakeEditor("first\n/", { blockStart: 1 })).from).toBe(7);
  });

  it("still stays shut mid-word on a line that follows a break", () => {
    expect(readSlashState(fakeEditor("first line\nand/or")).active).toBe(false);
  });

  it("stays shut while text is selected, where there is no single caret", () => {
    expect(readSlashState(fakeEditor("/", { empty: false })).active).toBe(false);
  });

  it("uses the last slash, so a second one restarts the query", () => {
    expect(readSlashState(fakeEditor("/head /tab"))).toMatchObject({ query: "tab" });
  });

  it("reports the document position of the slash, which is what gets replaced", () => {
    // Block starts at 10, the slash is the fifth character in "see /tab".
    expect(readSlashState(fakeEditor("see /tab", { blockStart: 10 })).from).toBe(14);
  });
});
