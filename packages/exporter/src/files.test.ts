import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import type { Note } from "@forkleaf/types";
import { DEFAULT_EXPORT_OPTIONS, exportWorkspace, toDocx, toHtml, toPlainText } from "./index";

const options = { ...DEFAULT_EXPORT_OPTIONS, format: "html" as const, title: "T" };
const note = (path: string, content: string) =>
  ({ id: path, workspaceId: "w", path, content, frontmatter: {}, dirty: false }) as unknown as Note;

describe("what a file on its own needs", () => {
  it("shows a card's answer and a formula once, and hides comments", async () => {
    const html = await toHtml("What is ATP? :: Energy\n\n$x^2$ %%private%%", {}, options);
    expect(html).toMatch(/<details class="fl-flashcard" open>/);
    expect(html).not.toContain("katex-html");
    expect(html).not.toContain("private");
  });

  it("turns links to notes it does not hold into words", async () => {
    const html = await toHtml("See [[Plan|the plan]].", {}, options);
    expect(html).toContain("<p>See the plan.</p>");
  });

  it("links pages in an archive to each other", async () => {
    const result = await exportWorkspace(
      [note("a/one.md", "# One\n\n[[Two]] [[Nowhere]]"), note("b/two.md", "# Two")],
      "html",
      options,
    );
    const zip = await JSZip.loadAsync(await result.blob.arrayBuffer());
    const page = await zip.file("a/one.html")!.async("string");
    expect(page).toMatch(/href="\.\.\/b\/two\.html"/);
    expect(page).toContain("Nowhere</p>");
  });
});

it("keeps what is ticked, the callout's title and the links' names in plain text", () => {
  expect(
    toPlainText("- [x] done\n  - [ ] not yet\n\n> [!tip] Try it\n> now\n\n[[a/b|the note]] %%x%%"),
  ).toBe("☑ done\n  ☐ not yet\n\nTry it\nnow\n\nthe note");
});

it("starts each numbered list at one in Word, and keeps a list inside a quote", async () => {
  const blob = await toDocx("1. a\n\ntext\n\n1. b\n\n> [!note] Title\n> words\n>\n> - inside", "T");
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const xml = await zip.file("word/document.xml")!.async("string");
  const ids = [...xml.matchAll(/<w:numId w:val="(\d+)"/g)].map((match) => match[1]);
  expect(new Set(ids).size).toBeGreaterThanOrEqual(3);
  for (const words of ["Title", "words", "inside"]) expect(xml).toContain(words);
  expect(xml).not.toContain("[!note]");
});
