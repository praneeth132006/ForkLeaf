import { CompletionContext } from "@codemirror/autocomplete";
import { EditorState } from "@codemirror/state";
import { markdownSlashCommands } from "./codemirror/slash-markdown";
import { browseSlashItems } from "./slash-items";
import { describe, expect, it, vi } from "vitest";
import type { InsertAction } from "./EditorToolbar";
import {
  APP_GROUP,
  filterSlashItems,
  groupSlashItems,
  insertTextOf,
  slashItems,
} from "./slash-items";

const flashcard: InsertAction = {
  id: "tool:flashcard",
  label: "Flashcard",
  hint: "Question :: Answer",
  icon: null,
  group: "Study",
  keywords: ["anki", "spaced repetition"],
  insert: "Question :: Answer",
};
const review: InsertAction = {
  id: "tool:flashcards",
  label: "Review flashcards",
  hint: "The cards due today",
  icon: null,
  group: "Study",
};
const graph: InsertAction = { id: "tool:graph", label: "Graph of my notes", hint: "", icon: null };

describe("slashItems", () => {
  it("puts everyday blocks first, the app's tools next, fine print last", () => {
    const groups = groupSlashItems(slashItems("rich", [flashcard, review, graph])).map(
      (group) => group.group,
    );
    expect(groups.slice(0, 5)).toEqual(["Text", "Lists", "Insert", "Study", APP_GROUP]);
    expect(groups).toContain("Formatting");
    expect(groups.indexOf("Formatting")).toBeGreaterThan(groups.indexOf(APP_GROUP));
  });

  it("keeps a surface's own rules about which blocks it can hold", () => {
    const rich = slashItems("rich").map((item) => item.id);
    const source = slashItems("source").map((item) => item.id);
    expect(rich).not.toContain("frontmatter");
    expect(source).toContain("frontmatter");
  });
});

describe("filterSlashItems", () => {
  it("still finds blocks by what people type", () => {
    expect(filterSlashItems("h1", "rich")[0]!.id).toBe("h1");
    expect(filterSlashItems("table", "rich")[0]!.id).toBe("table");
  });

  it("finds tools by name, keyword and group, ignoring the tool: prefix", () => {
    const extras = [flashcard, review, graph];
    expect(
      filterSlashItems("flash", "rich", extras)
        .map((item) => item.id)
        .slice(0, 3),
    ).toEqual(["flashcard", "tool:flashcard", "tool:flashcards"]);
    // The built-in card comes first: it is drawn as a card in the note.
    expect(filterSlashItems("anki", "rich", extras)[0]!.id).toBe("flashcard");
    expect(filterSlashItems("anki", "rich", extras).map((item) => item.id)).toContain(
      "tool:flashcard",
    );
    expect(filterSlashItems("study", "rich", extras).map((item) => item.id)).toEqual(
      expect.arrayContaining(["tool:flashcard", "tool:flashcards"]),
    );
    expect(filterSlashItems("zzzz", "rich", extras)).toEqual([]);
  });
});

describe("a bare slash", () => {
  it("shows the last choices, then every block, then every tool", () => {
    const extras = [flashcard, review, graph];
    const items = browseSlashItems("rich", extras, ["tool:graph", "table"]);
    expect(items.slice(0, 2).map((item) => [item.id, item.group])).toEqual([
      ["tool:graph", "Recent"],
      ["table", "Recent"],
    ]);
    const ids = items.map((item) => item.id);
    // Nothing is left to be found only by typing its name, and nothing is twice.
    expect([...ids].sort()).toEqual(
      slashItems("rich", extras)
        .map((item) => item.id)
        .sort(),
    );
    expect(ids.indexOf("tool:flashcards")).toBeGreaterThan(ids.indexOf("footnote"));
  });

  it("lists the six heading sizes in order", () => {
    const text = browseSlashItems("rich", [], []).filter((item) => item.group === "Text");
    expect(text.slice(0, 6).map((item) => item.id)).toEqual(["h1", "h2", "h3", "h4", "h5", "h6"]);
  });

  it("puts a checklist before a tool that starts with the same letters", () => {
    const claims = { ...graph, id: "tool:claims", label: "Check claims in this note" };
    expect(filterSlashItems("check", "rich", [claims])[0]!.id).toBe("task");
  });
});

describe("the Source menu", () => {
  const complete = (text: string) =>
    markdownSlashCommands(
      new CompletionContext(EditorState.create({ doc: text }), text.length, false),
    )!;

  it("is asked again for every letter, so Enter takes what was typed", () => {
    expect(complete("/table").options[0]!.label).toBe("/Table");
    expect(complete("/").validFor).toBeUndefined();
  });
});

describe("insertTextOf", () => {
  it("reads fixed text, calls a function at the moment of choosing, and is null for dialogs", () => {
    expect(insertTextOf(flashcard)).toBe("Question :: Answer");
    const make = vi.fn(() => "- [ ] Task 📅 2026-09-14");
    expect(insertTextOf({ ...review, insert: make })).toBe("- [ ] Task 📅 2026-09-14");
    expect(make).toHaveBeenCalledTimes(1);
    expect(insertTextOf(review)).toBeNull();
  });
});
