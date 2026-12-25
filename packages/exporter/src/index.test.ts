import { describe, it, expect } from "vitest";
import { toHtml, toPlainText, EXPORT_FORMATS } from "./index";
import type { ExportOptions } from "@forkleaf/types";

const options = (overrides: Partial<ExportOptions> = {}): ExportOptions => ({
  format: "html",
  title: "Test Note",
  includeFrontmatter: false,
  // Diagram rendering needs a browser; the diagram path is exercised by hand.
  renderDiagrams: false,
  theme: "light",
  ...overrides,
});

describe("toHtml", () => {
  it("produces a complete standalone document", async () => {
    const html = await toHtml("# Hello\n\nSome text.", {}, options());

    expect(html).toContain("<!doctype html>");
    expect(html).toContain("<title>Test Note</title>");
    // Styles are inlined so the file works with no network.
    expect(html).toContain("<style>");
    expect(html).not.toContain("<link");
    expect(html).toContain("<h1>Hello</h1>");
  });

  it("escapes the title rather than injecting it", async () => {
    const html = await toHtml("body", {}, options({ title: "</title><script>alert(1)</script>" }));

    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("strips scripts from note content", async () => {
    // A note opened from someone else's public repo is untrusted input, and an
    // exported HTML file is opened directly in a browser with no sandbox.
    const html = await toHtml("Hi <script>alert(1)</script>", {}, options());

    expect(html).not.toContain("<script>alert(1)");
    expect(html).not.toContain("onerror");
  });

  it("includes the frontmatter block only when asked", async () => {
    const withOut = await toHtml("Body", { title: "T", tags: ["x"] }, options());
    expect(withOut).not.toContain("tags:");

    const withIn = await toHtml(
      "Body",
      { title: "T", tags: ["x"] },
      options({ includeFrontmatter: true }),
    );
    expect(withIn).toContain("tags:");
  });

  it("leaves diagrams as code when rendering is off", async () => {
    const html = await toHtml("```mermaid\ngraph TD\n  A-->B\n```", {}, options());

    expect(html).toContain("graph TD");
    expect(html).toContain("<pre>");
  });

  it("carries print rules so PDF output paginates sensibly", async () => {
    const html = await toHtml("# Title", {}, options());
    expect(html).toContain("@media print");
    expect(html).toContain("break-inside: avoid");
  });

  it("switches palette for the dark theme", async () => {
    const light = await toHtml("x", {}, options({ theme: "light" }));
    const dark = await toHtml("x", {}, options({ theme: "dark" }));

    expect(light).toContain('data-theme="light"');
    expect(dark).toContain('data-theme="dark"');
    expect(light).not.toBe(dark);
  });

  it("renders gfm tables and task lists", async () => {
    const html = await toHtml("| a | b |\n| - | - |\n| 1 | 2 |\n\n- [x] done", {}, options());
    expect(html).toContain("<table>");
    expect(html).toContain('type="checkbox"');
  });
});

describe("toPlainText", () => {
  it("strips markdown syntax but keeps the words", () => {
    const text = toPlainText(
      "# Title\n\nSome **bold** and _italic_ and `code`.\n\n- item one\n- item two\n",
    );

    expect(text).toContain("Title");
    expect(text).toContain("Some bold and italic and code.");
    expect(text).toContain("item one");
    expect(text).not.toContain("**");
    expect(text).not.toContain("#");
  });

  it("keeps link text and drops the URL", () => {
    expect(toPlainText("See [the docs](https://example.com) here.")).toBe("See the docs here.");
  });

  it("keeps image alt text", () => {
    expect(toPlainText("![a diagram](x.png)")).toBe("a diagram");
  });

  it("keeps code block contents without the fences", () => {
    const text = toPlainText("```js\nconst a = 1;\n```");
    expect(text).toContain("const a = 1;");
    expect(text).not.toContain("```");
  });

  it("flattens task lists and quotes", () => {
    const text = toPlainText("> quoted\n\n- [x] done\n- [ ] todo");
    expect(text).toContain("quoted");
    expect(text).toContain("done");
    expect(text).not.toContain("[x]");
    expect(text).not.toContain(">");
  });

  it("turns table rows into tab-separated lines", () => {
    const text = toPlainText("| a | b |\n| - | - |\n| 1 | 2 |");
    expect(text).toContain("a\tb");
    expect(text).toContain("1\t2");
  });

  it("collapses runs of blank lines", () => {
    expect(toPlainText("a\n\n\n\n\nb")).toBe("a\n\nb");
  });
});

describe("format catalogue", () => {
  it("gives every format a label, description and extension", () => {
    for (const format of EXPORT_FORMATS) {
      expect(format.label.length).toBeGreaterThan(0);
      expect(format.description.length).toBeGreaterThan(0);
      expect(format.extension).toMatch(/^[a-z]+$/);
    }
  });

  it("has no duplicate formats", () => {
    const names = EXPORT_FORMATS.map((f) => f.format);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("toHtml — images", () => {
  const PIXEL =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

  it("inlines a relative image, which is what makes it survive the export", async () => {
    const html = await toHtml("![Chart](../assets/chart.png)", {}, options(), async (src) =>
      src === "../assets/chart.png" ? PIXEL : null,
    );

    expect(html).toContain(`src="${PIXEL}"`);
    expect(html).not.toContain("../assets/chart.png");
  });

  it("leaves the path alone when the image cannot be found", async () => {
    const html = await toHtml("![Gone](../assets/gone.png)", {}, options(), async () => null);

    expect(html).toContain("../assets/gone.png");
  });

  it("keeps producing the document when one image throws", async () => {
    const html = await toHtml("![One](../a.png) ![Two](../b.png)", {}, options(), async (src) => {
      if (src === "../a.png") throw new Error("unreadable");
      return PIXEL;
    });

    expect(html).toContain("../a.png");
    expect(html).toContain(`src="${PIXEL}"`);
  });

  it("asks for each distinct source once, however often it appears", async () => {
    const seen: string[] = [];
    await toHtml("![a](../x.png)\n\n![b](../x.png)", {}, options(), async (src) => {
      seen.push(src);
      return PIXEL;
    });

    expect(seen).toEqual(["../x.png"]);
  });

  it("does nothing at all without a resolver", async () => {
    const html = await toHtml("![Chart](../assets/chart.png)", {}, options());
    expect(html).toContain("../assets/chart.png");
  });
});

describe("toHtml — what a printed page needs", () => {
  it("puts the title on the page, since a PDF loses its filename", async () => {
    const html = await toHtml("Body text.", {}, options({ title: "Phishing attack types" }));

    expect(html).toContain('class="doc-title">Phishing attack types<');
    expect(html).toContain('class="doc-meta"');
  });

  it("escapes a title that would otherwise close the tag", async () => {
    const html = await toHtml("Body.", {}, options({ title: "</h1><script>alert(1)</script>" }));

    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("carries a footer that names the document and its origin", async () => {
    const html = await toHtml("Body.", {}, options({ title: "Runbook" }));

    expect(html).toContain('class="doc-foot"');
    expect(html).toContain("ForkLeaf");
    // Hidden on screen, shown on paper — the app's own chrome says this
    // everywhere else.
    expect(html).toContain(".doc-foot { display: none; }");
  });

  it("ends the footer with the document instead of floating it over the text", async () => {
    const html = await toHtml("Body.", {}, options({ title: "Runbook" }));

    // A fixed footer in a print frame resolves against the frame, not the
    // sheet, and comes down in the middle of the page on top of the words.
    expect(html).not.toContain("position: fixed");
    // It also has to sit in the text column, which is what `main` is.
    expect(html.indexOf('class="doc-foot"')).toBeLessThan(html.lastIndexOf("</main>"));
  });

  it("keeps a whole diagram on the sheet", async () => {
    const html = await toHtml("Body.", {}, options());

    // The renderer's floor — never below 60% of the laid-out size — is there
    // for a column that can scroll sideways. Paper cannot.
    expect(html).toContain("min-width: 0 !important");
    expect(html).toContain("max-width: 100% !important");
    expect(html).toContain("max-height: 215mm !important");
  });

  it("gives the page real margins, not just the first sheet", async () => {
    const html = await toHtml("Body.", {}, options());
    expect(html).toContain("@page { margin:");
  });

  it("spells out where a link goes, which paper cannot show otherwise", async () => {
    const html = await toHtml("Body.", {}, options());
    expect(html).toContain('a[href^="http"]::after');
  });

  /**
   * Code on paper.
   *
   * A code block scrolls sideways on screen. Printed, `overflow-x` is a hard
   * cut at the right margin instead: every long line came out of the printer
   * with its end missing and nothing to say it had been there.
   */
  it("wraps long code lines rather than cutting them off at the margin", async () => {
    const html = await toHtml("```\nconst x = 1;\n```", {}, options());
    const print = html.slice(html.indexOf("@media print"));

    expect(print).toContain("white-space: pre-wrap");
    expect(print).toContain("overflow-wrap: anywhere");
    expect(print).toContain("overflow: visible");
  });

  /**
   * Tables on paper.
   *
   * Kept whole, a table taller than a sheet cannot be printed at all, and one
   * a little too tall leaves most of a page blank before it. Broken across
   * sheets with its headings repeated, it reads.
   */
  it("lets a long table run over the page break, headings and all", async () => {
    const html = await toHtml("| a | b |\n| - | - |\n| 1 | 2 |", {}, options());
    const print = html.slice(html.indexOf("@media print"));

    expect(print).toContain("table { break-inside: auto;");
    expect(print).toContain("thead { display: table-header-group; }");
    expect(print).toContain("tr { break-inside: avoid; }");
    // The box that lets a table scroll on screen must not clip it on paper.
    expect(print).toContain(".table-wrap { overflow: visible;");
  });
});

describe("toHtml — a table wider than the page it is on", () => {
  /**
   * Eight columns of figures need the room eight columns need. Set loose in
   * the document, the table pushed the page itself sideways on a phone and
   * still set "North America" one word to a line.
   */
  it("puts a table in a box that can scroll", async () => {
    const html = await toHtml("| a | b |\n| - | - |\n| 1 | 2 |", {}, options());

    expect(html).toContain('<div class="table-wrap"><table>');
    expect(html).toContain("</table></div>");
    expect(html).toContain(".table-wrap { margin: 0 0 1.25rem; overflow-x: auto; }");
  });

  it("wraps every table in the note, not just the first", async () => {
    const two = "| a |\n| - |\n| 1 |\n\nBetween.\n\n| b |\n| - |\n| 2 |";
    const html = await toHtml(two, {}, options());

    expect(html.match(/table-wrap/g)?.length).toBeGreaterThanOrEqual(2);
    expect(html.match(/<table>/g)).toHaveLength(2);
  });

  it("leaves a note with no table exactly as it was", async () => {
    const html = await toHtml("Just prose.", {}, options());
    expect(html).not.toContain('<div class="table-wrap">');
  });

  it("keeps a long word from widening the page", async () => {
    const html = await toHtml("Body.", {}, options());
    expect(html).toContain("overflow-wrap: break-word");
  });
});

/**
 * Exported documents are printed, and printing has its own rules.
 *
 * The renderer marks images lazy, which is right on screen and wrong in a
 * print frame: a lazy image never approaches a viewport there, so it never
 * loads, and it prints as a gap.
 */
describe("HTML prepared for printing", () => {
  it("never leaves an image lazy", async () => {
    const html = await toHtml("![shot](https://example.com/a.png)", {}, options());

    expect(html).not.toContain('loading="lazy"');
    expect(html).toContain('decoding="sync"');
  });

  it("inlines the bytes an image needs to travel with the file", async () => {
    const html = await toHtml("![shot](./assets/a.png)", {}, options(), async (src) =>
      src === "./assets/a.png" ? "data:image/png;base64,AAA" : null,
    );

    expect(html).toContain('src="data:image/png;base64,AAA"');
    expect(html).not.toContain('src="./assets/a.png"');
  });

  it("keeps backgrounds and holds oversized images inside the page", async () => {
    const html = await toHtml("# Title", {}, options());

    expect(html).toContain("print-color-adjust: exact");
    expect(html).toContain("max-height: 88vh");
  });
});

describe("the document's title block", () => {
  it("does not print the title twice", async () => {
    const html = await toHtml(
      "# Phishing attacks\n\nBody.",
      {},
      options({
        title: "Phishing attacks",
      }),
    );

    // One heading: the document's own title block. The body's copy is gone.
    expect(html.match(/<h1\b/g)?.length).toBe(1);
    expect(html).toContain('class="doc-title">Phishing attacks</h1>');
  });

  it("keeps a first heading that says something else", async () => {
    const html = await toHtml(
      "# Introduction\n\nBody.",
      {},
      options({ title: "Phishing attacks" }),
    );

    expect(html).toContain(">Introduction</h1>");
  });
});

/**
 * The other half of "suggest a change to someone else's notes": the page that
 * invites it. Programmers have had this for twenty years; nobody has offered
 * it to people writing notes.
 */
describe("toHtml — inviting a correction", () => {
  const url = "https://github.com/me/notes/edit/main/notes/runbook.md";

  it("offers the reader a way to send a fix back", async () => {
    const html = await toHtml("# Runbook\n\nNeeds v14.", {}, { ...options(), suggestUrl: url });

    expect(html).toContain(url);
    expect(html).toContain("Suggest an edit");
    // Said plainly, because "suggest an edit" should not be a euphemism for
    // "you are about to need a GitHub account".
    expect(html).toContain("Opens this note on GitHub");
  });

  it("says nothing of the kind in an ordinary export", async () => {
    // A PDF in somebody's inbox has no author to reach and no repository
    // behind it.
    const html = await toHtml("# Runbook", {}, options());

    expect(html).not.toContain("Suggest an edit");
    // The rules for it stay in the stylesheet either way; what must not be
    // there is the block itself.
    expect(html).not.toContain('<aside class="doc-suggest"');
  });

  it("escapes the address rather than injecting it", async () => {
    const html = await toHtml(
      "# x",
      {},
      { ...options(), suggestUrl: '"><script>alert(1)</script>' },
    );

    expect(html).not.toContain("<script>alert(1)</script>");
  });
});

it("starts sections on their own page only when asked", async () => {
  const page = (sectionPages: boolean) =>
    toHtml("1. Q\n\n## Answers\n\n1. A", {}, { ...options(), sectionPages });
  expect(await page(true)).toContain("h2 { break-before: page; }");
  expect(await page(false)).not.toContain("break-before: page");
});
