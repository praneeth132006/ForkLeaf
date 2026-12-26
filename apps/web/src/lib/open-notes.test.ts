import { describe, expect, it } from "vitest";
import type { Note } from "@forkleaf/types";
import { withFreshCopy, withOtherTabCopy, withRestoredTab, withTab } from "./open-notes";

const note = (path: string, changes: Partial<Note> = {}): Note => ({
  id: `ws::${path}`,
  workspaceId: "ws",
  path,
  content: `saved ${path}`,
  frontmatter: {},
  baseSha: "old",
  updatedAt: null,
  dirty: false,
  ...changes,
});
const paths = (notes: Note[]) => notes.map(({ path }) => path);

describe("withTab", () => {
  it("adds a tab, and drops the oldest past the limit", () => {
    expect(paths(withTab([note("a"), note("b")], note("c"), 2))).toEqual(["b", "c"]);
  });

  it("keeps the copy already open, which may have been typed in", () => {
    const typed = note("a", { content: "typed", dirty: true });
    expect(withTab([typed], note("a"), 5)).toEqual([typed]);
  });
});

describe("withFreshCopy", () => {
  const shown = note("a");
  const latest = note("a", { content: "from GitHub", baseSha: "new" });

  it("replaces the saved copy on screen", () => {
    expect(withFreshCopy([shown, note("b")], shown, latest)).toEqual([latest, note("b")]);
  });

  it("never replaces unsaved writing", () => {
    const open = [note("a", { content: "typed", dirty: true })];
    expect(withFreshCopy(open, shown, latest)).toBe(open);
  });

  it("never replaces an edit that has been pushed since", () => {
    const open = [note("a", { content: "typed and pushed", baseSha: "newer" })];
    expect(withFreshCopy(open, shown, latest)).toBe(open);
  });

  it("does not bring back a tab that was closed", () => {
    const open = [note("b")];
    expect(withFreshCopy(open, shown, latest)).toBe(open);
  });
});

describe("withRestoredTab", () => {
  it("puts a tab back in its old place, before anything opened since", () => {
    const open = [note("a"), note("c"), note("new")];
    expect(paths(withRestoredTab(open, note("b"), ["a", "b", "c"]))).toEqual([
      "a",
      "b",
      "c",
      "new",
    ]);
  });
});

describe("withOtherTabCopy", () => {
  it("takes a second save that arrives before the first is on screen", () => {
    const shown = note("a");
    const first = { ...shown, content: "first" };
    const second = { ...shown, content: "second" };
    const open = withOtherTabCopy([shown], shown, first);
    expect(withOtherTabCopy(open, shown, second, "first")).toEqual([second]);
  });

  it("leaves what was typed here since", () => {
    const shown = note("a");
    const open = [{ ...shown, content: "typed" }];
    expect(withOtherTabCopy(open, shown, { ...shown, content: "theirs" }, "first")).toEqual(open);
  });
});
