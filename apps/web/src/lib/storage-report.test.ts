import { expect, it } from "vitest";
import { backupDue, measureNotes, readableSize } from "./storage-report";

it("measures notes in bytes, largest first", () => {
  const report = measureNotes([
    { path: "a.md", title: "A", content: "abc" },
    { path: "b.md", title: "B", content: "日本語" },
  ]);
  expect(report).toMatchObject({ total: 12, count: 2 });
  expect(report.largest.map((note) => note.path)).toEqual(["b.md", "a.md"]);
});

it("writes sizes the way people read them", () => {
  expect([0, 999, 1500, 25_000, 999_900, 3_200_000].map(readableSize)).toEqual([
    "0 B",
    "999 B",
    "1.5 KB",
    "25 KB",
    "1.0 MB",
    "3.2 MB",
  ]);
});

it("asks for a backup only when there is something to lose", () => {
  const now = Date.now();
  expect(backupDue(null, 2, now)).toBe(false);
  expect(backupDue(null, 20, now)).toBe(true);
  expect(backupDue(now - 86_400_000, 20, now)).toBe(false);
  expect(backupDue(now - 40 * 86_400_000, 20, now)).toBe(true);
});
