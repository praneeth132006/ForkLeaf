import { describe, expect, it } from "vitest";
import { imageSize, markdownToHtml, safeSegment, slugifyFilename } from "./index";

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

it("reads a width from a picture's description", () => {
  expect(imageSize("A chart|400")).toEqual({ alt: "A chart", width: 400 });
  expect(imageSize("|40x30")).toEqual({ alt: "", width: 40, height: 30 });
  expect(imageSize("a|b")).toEqual({ alt: "a|b" });
  const html = markdownToHtml("![Chart|400](a.png)");
  expect(html).toContain('width="400"');
  expect(html).toContain('alt="Chart"');
});
