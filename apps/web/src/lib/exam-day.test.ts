// @vitest-environment jsdom
import { expect, it } from "vitest";
import type { ExamQuestion } from "./exam";
import { dailyPlan, revisionSheet } from "./exam-day";

const now = new Date(2026, 11, 25, 23, 30);

it("spreads the questions over the days left", () => {
  expect(dailyPlan("2027-01-04", 90, now)).toBe(
    "10 days left. 10 questions a day covers all 90, with the last day free to go over them.",
  );
  expect(dailyPlan("2026-12-26", 90, now)).toContain("tomorrow");
  expect(dailyPlan("2026-12-25", 90, now)).toContain("today");
  expect(dailyPlan("2026-12-01", 90, now)).toContain("passed");
  expect(dailyPlan("", 90, now)).toBeNull();
});

it("prints the questions first and the answers after", () => {
  const sheet = revisionSheet("Biology", [
    { prompt: "What is ATP?", expected: "Energy\n\ncarrier" },
    { prompt: "Where?", expected: "Mitochondria" },
  ] as ExamQuestion[]);
  expect(sheet.indexOf("2. Where?")).toBeLessThan(sheet.indexOf("## Answers"));
  expect(sheet).toContain("1. Energy carrier");
});
