import { describe, expect, it } from "vitest";
import { readDue, writtenOn } from "./due-date";

const now = new Date(2026, 11, 20);
const date = (text: string, dayFirst = false) => readDue(text, { now, dayFirst })?.date;

describe("readDue", () => {
  it("reads the ways people write a date", () => {
    for (const text of [
      "x 📅 2026-12-28",
      "x due: 2026-12-28",
      "x by 28.12.2026",
      "x by 28.12.",
      "x due 12/28",
      "x by 28/12/26",
      "x by Dec 28",
      "x by December 28th, 2026",
      "x before 28 Dec",
      "x due on the 28th of December",
      "x 期限: 12月28日",
      "x bis zum 28.12.2026",
    ]) {
      expect([text, date(text)]).toEqual([text, "2026-12-28"]);
    }
  });

  it("follows the device where 3/4 could be either", () => {
    expect(date("by 3/4/2027", true)).toBe("2027-04-03");
    expect(date("by 3/4/2027", false)).toBe("2027-03-04");
  });

  it("takes the nearest year when none is given", () => {
    expect(date("by Jan 5")).toBe("2027-01-05");
  });

  it("counts weekdays from when the note was written", () => {
    // 2026-12-21 is a Monday.
    expect(readDue("by Friday", { written: "2026-12-21" })?.date).toBe("2026-12-25");
    expect(readDue("due tomorrow", { written: "2026-12-31" })?.date).toBe("2027-01-01");
    expect(readDue("by next Monday", { written: "2026-12-21" })?.date).toBe("2026-12-28");
    expect(readDue("by Friday", { now })).toEqual({ date: null, words: "Friday" });
  });

  it("leaves words that only look like a date alone", () => {
    for (const text of [
      "written by Sam",
      "by marching on",
      "due 31.02.2026",
      "stand by 5 people",
      "version 1.2.2026",
    ]) {
      expect([text, readDue(text, { now })]).toEqual([text, null]);
    }
  });
});

it("knows when a note was written", () => {
  expect(writtenOn("journal/2026-12-21.md")).toBe("2026-12-21");
  expect(writtenOn("a.md", "2026-01-02T10:00:00Z")).toBe("2026-01-02");
  expect(writtenOn("2026-01-01/a.md")).toBeNull();
});
