import { describe, expect, it } from "vitest";

import { buildRows } from "./EditorToolbar";
import type { InsertAction } from "./EditorToolbar";

function action(id: string, label: string, hint = "", keywords?: string[]): InsertAction {
  return { id, label, hint, icon: null, ...(keywords ? { keywords } : {}) };
}

const ACTIONS: InsertAction[] = [
  action("flashcard", "Flashcard", "A question and its answer, as a card in the note"),
  action("canvas", "Canvas", "A board of cards and arrows, right here in the note"),
  action("reading", "Spaced reading", "Today's highlights from PDFs and saved pages, to reread"),
  action("deck", "Flashcards: shared deck", "Share this note's cards as a public deck"),
  action("decision", "Decision", "Options with weighed pros and cons", ["tradeoff"]),
];

const ids = (rows: { action: InsertAction }[]) => rows.map((row) => row.action.id);

describe("the blocks menu, with nothing typed", () => {
  it("lists every block when nothing has been used yet", () => {
    const rows = buildRows(ACTIONS, [], "");

    expect(ids(rows)).toEqual(["flashcard", "canvas", "reading", "deck", "decision"]);
    // One ungrouped list needs no heading over it saying it is the list.
    expect(rows.every((row) => row.heading === undefined)).toBe(true);
  });

  it("lifts recent blocks to the top, in the order they were used", () => {
    const rows = buildRows(ACTIONS, ["deck", "canvas"], "");

    expect(ids(rows)).toEqual(["deck", "canvas", "flashcard", "reading", "decision"]);
  });

  it("heads each group once, so the two lists can be told apart", () => {
    const rows = buildRows(ACTIONS, ["deck"], "");

    expect(rows.map((row) => row.heading)).toEqual([
      "Recent",
      "All blocks",
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("does not repeat a recent block further down the list", () => {
    const rows = buildRows(ACTIONS, ["deck"], "");

    expect(ids(rows).filter((id) => id === "deck")).toHaveLength(1);
  });

  it("ignores a remembered block that no longer exists", () => {
    // A block removed from the app, still sitting in this browser's storage.
    const rows = buildRows(ACTIONS, ["a-block-that-was-retired", "canvas"], "");

    expect(ids(rows)).toEqual(["canvas", "flashcard", "reading", "deck", "decision"]);
  });
});

describe("the blocks menu, while searching", () => {
  it("keeps only what matches", () => {
    expect(ids(buildRows(ACTIONS, [], "canvas"))).toEqual(["canvas"]);
  });

  it("ignores case and surrounding space", () => {
    expect(ids(buildRows(ACTIONS, [], "  CANVAS "))).toEqual(["canvas"]);
  });

  it("puts a match on the name above a match in the description", () => {
    // "card" is in the Flashcard and shared-deck *labels*, and in the
    // flashcard and canvas *hints*. The names you typed come first.
    const rows = buildRows(ACTIONS, [], "card");

    expect(ids(rows).slice(0, 2)).toEqual(["flashcard", "deck"]);
    expect(ids(rows)).toContain("canvas");
  });

  it("finds a block by its description", () => {
    expect(ids(buildRows(ACTIONS, [], "pdfs"))).toEqual(["reading"]);
  });

  it("finds a block by a keyword it is not named after", () => {
    expect(ids(buildRows(ACTIONS, [], "tradeoff"))).toEqual(["decision"]);
  });

  it("drops the headings, so matches sit next to each other", () => {
    const rows = buildRows(ACTIONS, ["deck"], "card");

    expect(rows.every((row) => row.heading === undefined)).toBe(true);
  });

  it("returns nothing when nothing matches, rather than everything", () => {
    expect(buildRows(ACTIONS, ["deck"], "xyzzy")).toEqual([]);
  });
});
