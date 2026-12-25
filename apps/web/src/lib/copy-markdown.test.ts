import { expect, it } from "vitest";
import { markdownToCopy } from "./copy-markdown";

it("copies the note and its properties, and not when it was written", () => {
  const text = markdownToCopy({
    content: "Hello",
    frontmatter: {
      title: "Plan",
      created: "2026-12-24T15:54:53Z",
      updated: "2026-12-25T01:00:00Z",
    } as never,
  });
  expect(text).toContain("title: Plan");
  expect(text).toContain("Hello");
  expect(text).not.toContain("2026");
});
