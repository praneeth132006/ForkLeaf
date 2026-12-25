import { describe, expect, it } from "vitest";
import { markdownToHtml } from "./render";
import { textDirection } from "./direction";

describe("text that runs from right to left", () => {
  it("goes by the first letter", () => {
    expect(textDirection("12. שלום world")).toBe("rtl");
    expect(textDirection("Hello שלום")).toBe("ltr");
    expect(textDirection("123 …")).toBeNull();
  });

  it("marks only what differs from what is around it", () => {
    const html = markdownToHtml("Hello\n\n- مرحبا\n- hello again\n\nשלום");
    expect(html).toContain("<p>Hello</p>");
    expect(html).toContain('<ul dir="rtl">');
    expect(html).toContain('<li dir="ltr">hello again</li>');
    expect(html).toContain('<p dir="rtl">שלום</p>');
  });

  it("leaves left-to-right notes as they were", () => {
    expect(markdownToHtml("# A\n\n> b\n\n- c")).not.toContain("dir=");
  });
});

it("names each checkbox after its own task", () => {
  const html = markdownToHtml("- [ ] Buy **milk**\n  - [x] Oat milk");
  expect(html).toContain('aria-label="Buy milk"');
  expect(html).toContain('aria-label="Oat milk"');
});
