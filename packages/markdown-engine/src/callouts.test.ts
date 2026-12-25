import { describe, expect, it } from "vitest";
import { hideComments, linksAsWords, markdownToHtml, readCallout } from "./index";

describe("callouts", () => {
  it("draws one as a box with its title", () => {
    const html = markdownToHtml("> [!warning] Mind the **gap**\n> between\n>\n> - a");
    expect(html).toContain('<div class="fl-callout fl-callout-warning">');
    expect(html).toContain('<p class="fl-callout-title">Mind the <strong>gap</strong></p>');
    expect(html).toContain("<p>between</p>");
    expect(html).toContain("<li>a</li>");
  });

  it("folds one that asks to be folded, and opens it for a file", () => {
    const folded = "> [!faq]- Why?\n> Because.";
    expect(markdownToHtml(folded)).toContain(
      '<details class="fl-callout fl-callout-question">\n<summary class="fl-callout-title">Why?',
    );
    expect(markdownToHtml(folded, { open: true })).toMatch(/<details[^>]* open/);
  });

  it("names itself when nobody else did, and leaves quotes alone", () => {
    expect(readCallout("[!my-kind]")).toMatchObject({ tone: "note", title: "My kind" });
    expect(readCallout("Said [!note]")).toBeNull();
    expect(markdownToHtml("> just a quote")).toContain("<blockquote>");
  });
});

describe("comments", () => {
  it("are taken out, keeping the lines below where they were", () => {
    expect(hideComments("a %%hidden%% b")).toBe("a  b");
    expect(hideComments("a\n%%\nx\n\ny\n%%\nb")).toBe("a\n\n\n\n\n\nb");
  });

  it("are not looked for in code, or where the signs mean per cent", () => {
    for (const text of ["```mermaid\n%% a %%\n```", "`%%x%%`", "50%% to 60%%", "%% never closed"]) {
      expect(hideComments(text)).toBe(text);
    }
  });
});

it("reads links as their words", () => {
  expect(linksAsWords("See [[a/plan|the plan]] and `[[code]]`.")).toBe(
    "See the plan and `[[code]]`.",
  );
});

it("writes a formula once for a file with no KaTeX styles", () => {
  const html = markdownToHtml("$x^2$", { math: "mathml" });
  expect(html).toContain("<math");
  expect(html).not.toContain("katex-html");
});
