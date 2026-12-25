import { describe, expect, it } from "vitest";
import { allDecisions, calendarEntries, monthGrid, toIcs } from "./calendar";

const now = new Date(2026, 11, 20);
const note = (path: string, content = "", frontmatter: Record<string, unknown> = {}) => ({
  path,
  title: path,
  content,
  frontmatter,
});

describe("calendarEntries", () => {
  it("gathers dated to-dos, dated notes and daily notes", () => {
    const entries = calendarEntries(
      [
        note("plan.md", "- [ ] ship 📅 2026-12-24\n- [x] book by 23 Dec 2026\n- [ ] no date", {
          "Due Date": "2026-12-31",
        }),
        note("journal/2026-12-22.md"),
      ],
      now,
    );
    expect(entries.map((entry) => [entry.date, entry.kind, entry.done])).toEqual([
      ["2026-12-22", "journal", false],
      ["2026-12-23", "task", true],
      ["2026-12-24", "task", false],
      ["2026-12-31", "note", false],
    ]);
    expect(entries[2]!.text).toBe("ship");
  });

  it("writes a calendar file with what is left to do", () => {
    const file = toIcs(
      calendarEntries([note("a.md", `- [ ] a, b; ${"é".repeat(60)} 📅 2026-12-31`)], now),
      now,
    );
    expect(file).toContain("DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101");
    expect(file).toContain("SUMMARY:a\\, b\\; é");
    for (const line of file.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});

it("starts a month's grid on the week's first day", () => {
  // 1 December 2026 is a Tuesday.
  expect(monthGrid(2026, 11, 1)[0]).toBe("2026-11-30");
  expect(monthGrid(2026, 11, 0)[0]).toBe("2026-11-29");
});

it("lists decisions, open ones first and then the newest", () => {
  const block = (lines: string) => `\`\`\`decision\n${lines}\n\`\`\``;
  const found = allDecisions([
    note("journal/2026-12-01.md", "Decision: launch on Monday"),
    note("a.md", block("question: DB?\noption: A\nchosen: A\nhistory:\n- 2026-12-05: chose A (0)")),
    note("b.md", block("question: Name?\noption: X")),
  ]);
  expect(found.map((each) => [each.question, each.chosen, each.date])).toEqual([
    ["Name?", "", null],
    ["DB?", "A", "2026-12-05"],
    ["", "Launch on Monday", "2026-12-01"],
  ]);
});
