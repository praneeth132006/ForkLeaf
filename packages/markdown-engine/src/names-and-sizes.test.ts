import { describe, expect, it } from "vitest";
import { imageSize, markdownToHtml, nameAsTyped, safeSegment, slugifyFilename } from "./index";

describe("names every computer accepts", () => {
  it("steps around what Windows reserves", () => {
    expect(slugifyFilename("CON")).toBe("con-note");
    expect(safeSegment("aux.tar.md")).toBe("aux-note.tar.md");
    expect(slugifyFilename("Console")).toBe("console");
    expect(slugifyFilename("Version 1.2 notes")).toBe("version-1.2-notes");
  });

  it("shortens at a word", () => {
    const name = slugifyFilename("a long title ".repeat(40));
    expect(name.length).toBeLessThanOrEqual(180);
    expect(name).toMatch(/-(?:a|long|title)$/);
  });
});

it("keeps a new name the way it was typed", () => {
  expect(nameAsTyped("Heap.md")).toBe("Heap");
  expect(nameAsTyped("  My Garden  Plan ")).toBe("My Garden Plan");
  expect(nameAsTyped("Q1/Q2: [draft] #3")).toBe("Q1-Q2- -draft- -3");
  expect(nameAsTyped("Version 1.2")).toBe("Version 1.2");
  expect(nameAsTyped("../..")).toBe("untitled");
  expect(nameAsTyped("CON")).toBe("CON-note");
});

it("reads a width from a picture's description", () => {
  expect(imageSize("A chart|400")).toEqual({ alt: "A chart", width: 400 });
  expect(imageSize("|40x30")).toEqual({ alt: "", width: 40, height: 30 });
  expect(imageSize("a|b")).toEqual({ alt: "a|b" });
  const html = markdownToHtml("![Chart|400](a.png)");
  expect(html).toContain('width="400"');
  expect(html).toContain('alt="Chart"');
});
