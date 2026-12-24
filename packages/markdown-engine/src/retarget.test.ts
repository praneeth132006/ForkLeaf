import { describe, expect, it } from "vitest";
import { retargetLinks } from "./retarget";

const note = (path: string, content = "", title = path.replace(/^.*\/|\.md$/g, "")) => ({
  path,
  title,
  content,
});
const move = (from: string, to: string) => new Map([[from, to]]);

describe("retargetLinks", () => {
  it("follows a rename, keeping headings, labels and embeds", () => {
    const changed = retargetLinks(
      [
        note("new-plan.md"),
        note("a.md", "See [[Old plan]], [[old-plan#Risks|the risks]] and ![[old-plan]]."),
      ],
      move("old-plan.md", "new-plan.md"),
    );
    expect([...changed]).toEqual([
      ["a.md", "See [[new-plan]], [[new-plan#Risks|the risks]] and ![[new-plan]]."],
    ]);
  });

  it("leaves links that still find the note", () => {
    const changed = retargetLinks(
      [
        { ...note("new.md", "", "Road map"), aliases: ["RM"] },
        note("a.md", "[[Road map]] [[RM]]"),
        note("b.md", "[[kept]]"),
        note("archive/kept.md"),
      ],
      new Map([
        ["old.md", "new.md"],
        ["kept.md", "archive/kept.md"],
      ]),
    );
    expect(changed.size).toBe(0);
  });

  it("does not touch code or links to other notes", () => {
    const content = "`[[old]]` [[older]]\n\n```\n[[old]]\n```\n";
    expect(
      retargetLinks(
        [note("new.md"), note("older.md"), note("a.md", content)],
        move("old.md", "new.md"),
      ).size,
    ).toBe(0);
  });

  it("spells out the folder when the name alone would find another note", () => {
    const changed = retargetLinks(
      [note("b/plan.md"), note("plan.md"), note("a.md", "[[draft]]")],
      move("b/draft.md", "b/plan.md"),
    );
    expect(changed.get("a.md")).toBe("[[b/plan]]");
  });

  it("keeps a link on its own note when the new name would take it over", () => {
    const changed = retargetLinks(
      [note("plan.md"), note("deep/plan.md"), note("a.md", "[[plan]]")],
      move("draft.md", "plan.md"),
    );
    expect(changed.get("a.md")).toBe("[[deep/plan]]");
  });

  it("follows Markdown links and pictures too", () => {
    const changed = retargetLinks(
      [note("work/new.md"), note("a.md", "[x](./work/old.md#top) ![y](work/assets/p.png)")],
      new Map([
        ["work/old.md", "work/new.md"],
        ["work/assets/p.png", "work/img/p.png"],
      ]),
    );
    expect(changed.get("a.md")).toBe("[x](work/new.md#top) ![y](work/img/p.png)");
  });
});
