import { expect, it } from "vitest";
import { runQuery } from "./note-query";

const note = (path: string, frontmatter: Record<string, unknown>, content = "") => ({
  path,
  title: path.split("/").pop()!.replace(".md", "").toUpperCase(),
  content,
  frontmatter,
});
const notes = [
  note(
    "projects/a.md",
    { status: "active", due: "2026-12-20", rating: 9, tags: ["work"] },
    "- [ ] one\n- [x] two",
  ),
  note("projects/b.md", { status: "done", due: "2027-01-05", rating: 10 }),
  note("projects/deep/c.md", { status: "Active" }, "about #work/legal"),
  note("home/from.md", { status: "active", rating: 2 }),
];
const now = new Date(2026, 11, 25);
const titles = (query: string) => runQuery(query, notes, now).rows.map((row) => row.title);

it("makes a table of properties", () => {
  expect(
    runQuery('TABLE status, due AS "Due by"\nFROM "projects"\nSORT due desc', notes, now),
  ).toEqual({
    columns: ["status", "Due by"],
    rows: [
      { path: "projects/b.md", title: "B", cells: ["done", "2027-01-05"] },
      { path: "projects/a.md", title: "A", cells: ["active", "2026-12-20"] },
      { path: "projects/deep/c.md", title: "C", cells: ["Active", ""] },
    ],
    total: 3,
  });
});

it("filters by tag, property, number and date", () => {
  expect(titles("LIST FROM #work")).toEqual(["A", "C"]);
  expect(titles('LIST FROM "projects" AND -#work')).toEqual(["B"]);
  expect(titles('LIST WHERE status = "active" SORT rating DESC')).toEqual(["A", "FROM", "C"]);
  expect(titles("LIST WHERE rating > 9")).toEqual(["B"]);
  expect(titles("LIST WHERE due < date(today)")).toEqual(["A"]);
  expect(titles("LIST WHERE !due")).toEqual(["C", "FROM"]);
  expect(titles('LIST WHERE (rating > 9 or rating < 3) and status != "done"')).toEqual(["FROM"]);
  expect(titles('LIST WHERE contains(tags, "work")')).toEqual(["A"]);
  expect(titles('LIST WHERE file.name = "from"')).toEqual(["FROM"]);
});

it("lists tasks, and says how many a limit left out", () => {
  expect(runQuery('TASK FROM "projects"', notes, now).rows.map((row) => row.cells[0])).toEqual([
    "☐ one",
    "☑ two",
  ]);
  const some = runQuery("LIST LIMIT 1", notes, now);
  expect([some.rows.length, some.total]).toEqual([1, 4]);
});

it("names what it cannot read instead of guessing", () => {
  const says = (query: string) => {
    try {
      runQuery(query, notes, now);
      return "";
    } catch (error) {
      return (error as Error).message;
    }
  };
  expect(says("TABLE a GROUP BY b")).toMatch(/GROUP BY is not supported/);
  expect(says("LIST WHERE length(a) > 2")).toMatch(/length\(a\)/);
  expect(says("LIST WHERE status = active")).toMatch(/quotes/);
  expect(says("CALENDAR x")).toMatch(/TABLE, LIST or TASK/);
  expect(says("LIST FROM projects")).toMatch(/FROM takes/);
});
