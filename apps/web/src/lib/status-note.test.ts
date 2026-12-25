import { expect, it } from "vitest";
import { withDue } from "./due-date";
import { statusNote } from "./status-note";
import { findTasks, setTaskText, withPerson } from "./tasks";

const now = new Date(2026, 11, 25);
const notes = [
  {
    path: "launch/plan.md",
    title: "Plan",
    content:
      "- [ ] Book venue @ana 📅 2026-12-01\n- [ ] Print flyers @sam 📅 2026-12-28\n- [x] Pick a date @ana\n- [ ] Think",
  },
  { path: "home/list.md", title: "List", content: "- [ ] Milk" },
  { path: "status/old.md", title: "Old", content: "- [ ] never" },
];

it("says where a folder stands, with links and no new boxes", () => {
  const { title, content } = statusNote(notes, { folder: "launch" }, now);
  expect(title).toBe("2026-12-25 Status launch");
  expect(content).toContain("3 open, 1 overdue, 1 done.");
  expect(content).toContain("## Overdue (1)\n\n- Book venue @ana");
  expect(content).toContain("[[launch/plan|Plan]]");
  expect(content).not.toMatch(/\[[ x]\]|Milk/);
});

it("is a page for one person", () => {
  const { content } = statusNote(notes, { person: "Ana" }, now);
  expect(content).toContain("1 open, 1 overdue, 1 done.");
  expect(content).not.toContain("flyers");
});

it("moves a date however it was written", () => {
  expect(withDue("Call Sam by Friday, early", "2026-12-28")).toBe("Call Sam 📅 2026-12-28, early");
  expect(withDue("Pay 📅 2026-12-01 @sam", "2026-12-28")).toBe("Pay 📅 2026-12-28 @sam");
  expect(withDue("Read", "2026-12-28")).toBe("Read 📅 2026-12-28");
});

it("gives a to-do to someone else, and writes only that line", () => {
  expect(withPerson("Call @sam today", "ana")).toBe("Call @ana today");
  expect(withPerson("Call Bob", "ana")).toBe("Call Bob @ana");
  const content = "- [ ] one\n> 1. [ ] two";
  const task = findTasks(content)[1]!;
  expect(setTaskText(content, task, "two $& more")).toBe("- [ ] one\n> 1. [ ] two $& more");
  expect(setTaskText("- [ ] other", task, "x")).toBeNull();
});
