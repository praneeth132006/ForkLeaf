import { expect, it } from "vitest";
import { splitNote } from "./split-note";

const note =
  "# Biology\n\nOpening[^a].\n\n## Cells\n\nSmall[^b].\n\n### Walls\n\nThick\n\n```\n## not a heading\n```\n\n## Genes\n\nLong\n\n## Empty\n\n[^a]: first\n[^b]: second";

it("makes a note of each section and leaves its heading with a link", () => {
  const split = splitNote(note, "uni/biology.md", ["uni/genes.md"])!;
  expect(split.parts.map((part) => part.path)).toEqual([
    "uni/cells.md",
    "uni/genes-2.md",
    "uni/empty.md",
  ]);
  expect(split.parts[0]!.content).toContain("# Cells\n\nSmall[^b].\n\n### Walls");
  expect(split.parts[0]!.content).toContain("## not a heading");
  expect(split.parts[0]!.content).toContain("[^b]: second");
  expect(split.content).toContain("# Biology\n\nOpening[^a].\n\n## Cells\n\n[[uni/cells]]");
  expect(split.content).toContain("[^a]: first");
  expect(split.content).not.toContain("Small");
});

it("has nothing to do for a note with one section or none", () => {
  expect(splitNote("# A\n\n## B\n\ntext", "a.md", [])).toBeNull();
  expect(splitNote("just words", "a.md", [])).toBeNull();
});
