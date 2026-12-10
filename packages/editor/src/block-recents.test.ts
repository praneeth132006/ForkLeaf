import { describe, expect, it } from "vitest";

import { MAX_RECENTS, readRecents, rememberBlock } from "./block-recents";

/** A `Storage` that lives in memory, so the tests say what they mean. */
function fakeStorage(seed?: string): Storage {
  const map = new Map<string, string>();
  if (seed !== undefined) map.set("forkleaf:block-recents", seed);
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => void map.delete(key),
    setItem: (key, value) => void map.set(key, value),
  };
}

describe("remembering which blocks get used", () => {
  it("puts the most recent choice first", () => {
    const store = fakeStorage();
    rememberBlock("flashcard", store);
    rememberBlock("canvas", store);

    expect(readRecents(store)).toEqual(["canvas", "flashcard"]);
  });

  it("moves a repeat to the front rather than listing it twice", () => {
    const store = fakeStorage();
    rememberBlock("flashcard", store);
    rememberBlock("canvas", store);
    rememberBlock("flashcard", store);

    expect(readRecents(store)).toEqual(["flashcard", "canvas"]);
  });

  it("forgets the oldest once it is full", () => {
    const store = fakeStorage();
    for (const id of ["a", "b", "c", "d", "e"]) rememberBlock(id, store);

    const recents = readRecents(store);
    expect(recents).toHaveLength(MAX_RECENTS);
    expect(recents).toEqual(["e", "d", "c", "b"]);
    expect(recents).not.toContain("a");
  });

  it("ignores a stored value that is not a list of ids", () => {
    // Another tab, an older build, or someone with the console open. None of
    // those should stop the menu opening.
    expect(readRecents(fakeStorage("not json at all"))).toEqual([]);
    expect(readRecents(fakeStorage('{"flashcard":1}'))).toEqual([]);
    expect(readRecents(fakeStorage('["canvas", 7, null]'))).toEqual(["canvas"]);
  });

  it("carries on when there is no storage to write to", () => {
    // Server rendering, or a browser that refuses. The menu still works; it
    // just does not remember.
    expect(readRecents(undefined)).toEqual([]);
    expect(() => rememberBlock("flashcard", undefined)).not.toThrow();
    expect(rememberBlock("flashcard", undefined)).toEqual(["flashcard"]);
  });

  it("carries on when writing throws", () => {
    const store = fakeStorage();
    store.setItem = () => {
      throw new Error("quota exceeded");
    };

    expect(() => rememberBlock("flashcard", store)).not.toThrow();
  });
});
