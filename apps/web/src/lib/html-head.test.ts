import { describe, expect, it } from "vitest";
import { metaTags, readHtmlHead, titleText } from "./html-head";

const page = (...pieces: string[]) =>
  new Response(
    new ReadableStream({
      start(controller) {
        for (const piece of pieces) controller.enqueue(new TextEncoder().encode(piece));
        controller.close();
      },
    }),
    { headers: { "content-type": "text/html" } },
  );

describe("reading a page's head", () => {
  it("finds a title and meta tags, whatever their case or attributes", () => {
    const html = `<HEAD><metadata x="1"><META name="a" content="b"><Title data-x>İ Hello</TITLE>`;
    expect(titleText(html)).toBe("İ Hello");
    expect(metaTags(html)).toEqual([`<META name="a" content="b">`]);
    expect(titleText("<p>none</p>")).toBeNull();
  });

  it("stops at the ending, even one split across two pieces", async () => {
    expect(await readHtmlHead(page("<title>a</title></he", "ad>", "body"), 1000)).toBe(
      "<title>a</title></head>",
    );
    expect(await readHtmlHead(page("x".repeat(50)), 10)).toHaveLength(10);
  });

  it("reads a page built to be slow in no time", async () => {
    // Sixteen seconds each, before.
    const started = performance.now();
    for (const unit of ["<title ", "<meta ", "<title>"]) {
      const pieces = Array.from({ length: 64 }, () => unit.repeat(1200));
      const html = (await readHtmlHead(page(...pieces), 512 * 1024))!;
      titleText(html);
      metaTags(html);
    }
    expect(performance.now() - started).toBeLessThan(2000);
  });
});
