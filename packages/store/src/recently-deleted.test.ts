import { describe, expect, it } from "vitest";
import type { LocalAsset, Note } from "@forkleaf/types";
import { MemoryDatabase } from "./memory-db";
import { NoteRepository } from "./note-repository";
import { SyncEngine } from "./sync-engine";

const WS = "local";

/** A notebook with no repository behind it: nothing here can come from git. */
function notebook() {
  let clock = new Date("2026-12-01T10:00:00.000Z");
  const now = () => clock;
  const db = new MemoryDatabase();
  const gateway = {
    listTree: async () => [],
    listAllPaths: async () => [],
    readFile: async () => null,
    commit: async () => ({ sha: "c", blobShas: {}, squashed: false }),
  };
  const sync = new SyncEngine({ db, gateway, now, mode: "manual" });
  const notes = new NoteRepository({ db, gateway, sync, now });
  const write = (path: string, content: string, frontmatter = {}) =>
    notes.saveNote(
      {
        id: `${WS}::${path}`,
        workspaceId: WS,
        path,
        content: "",
        frontmatter: {},
        baseSha: null,
        updatedAt: null,
        dirty: true,
      } satisfies Note,
      content,
      frontmatter,
    );
  const picture = (path: string): LocalAsset => ({
    id: `${WS}::${path}`,
    workspaceId: WS,
    path,
    mimeType: "image/png",
    data: "AAAA",
    createdAt: "2026-12-01T00:00:00.000Z",
    pushed: false,
  });
  return {
    db,
    notes,
    write,
    picture,
    wait: (days: number) => {
      clock = new Date(clock.getTime() + days * 86_400_000);
    },
  };
}

describe("deleting a note", () => {
  it("can be undone, properties and pictures included", async () => {
    const { db, notes, write, picture } = notebook();
    await write("work/plan.md", "# Plan\n\n![shot](./assets/a.png)", { tags: ["q1"] });
    await db.putAsset(picture("work/assets/a.png"));

    const id = await notes.deletePath(WS, "work/plan.md");
    expect(await db.getNote(`${WS}::work/plan.md`)).toBeUndefined();
    expect(await db.getAsset(`${WS}::work/assets/a.png`)).toBeUndefined();

    expect(await notes.restoreDeleted(WS, id!, [])).toBe("work/plan.md");
    expect(await db.getNote(`${WS}::work/plan.md`)).toMatchObject({
      content: expect.stringContaining("# Plan"),
      frontmatter: { tags: ["q1"] },
    });
    expect(await db.getAsset(`${WS}::work/assets/a.png`)).toBeDefined();
    expect(await notes.bin.list(WS)).toEqual([]);
  });

  it("comes back beside a new note of the same name, not over it", async () => {
    const { db, notes, write } = notebook();
    await write("plan.md", "old");
    const id = await notes.deletePath(WS, "plan.md");
    await write("plan.md", "new");

    expect(await notes.restoreDeleted(WS, id!, ["plan.md"])).toBe("plan-2.md");
    expect((await db.getNote(`${WS}::plan.md`))?.content).toBe("new");
  });

  it("is forgotten after thirty days, text and all", async () => {
    const { notes, write, wait } = notebook();
    await write("plan.md", "old");
    const id = await notes.deletePath(WS, "plan.md");
    wait(29);
    expect(await notes.bin.list(WS)).toHaveLength(1);
    wait(2);
    expect(await notes.bin.list(WS)).toEqual([]);
    expect(await notes.bin.read(id!)).toBeUndefined();
  });

  it("still works when there is no room to keep a copy", async () => {
    const { db, notes, write } = notebook();
    await write("plan.md", "old");
    db.putMeta = async () => {
      throw new Error("full");
    };
    expect(await notes.deletePath(WS, "plan.md")).toBeNull();
    expect(await db.getNote(`${WS}::plan.md`)).toBeUndefined();
  });
});

describe("a folder on a device-only notebook", () => {
  it("keeps every note and file it held when deleted", async () => {
    const { db, notes, write, picture } = notebook();
    await write("a/one.md", "one");
    await write("a/two.md", "two");
    await db.putAsset(picture("a/loose.png"));

    const ids = await notes.deleteFolderContents(WS, "a", ["a/one.md", "a/two.md"]);
    expect(ids).toHaveLength(3);
    for (const id of ids) await notes.restoreDeleted(WS, id, []);
    expect((await notes.listNotes(WS)).map((note) => note.path).sort()).toEqual([
      "a/one.md",
      "a/two.md",
    ]);
    expect(await db.getAsset(`${WS}::a/loose.png`)).toBeDefined();
  });

  it("takes its pictures along when renamed", async () => {
    const { db, notes, write, picture } = notebook();
    await write("a/one.md", "![x](./assets/a.png)");
    await db.putAsset(picture("a/assets/a.png"));

    await notes.moveFolderContents(WS, "a", "b", ["a/one.md"]);
    expect((await db.getNote(`${WS}::b/one.md`))?.content).toContain("](assets/a.png)");
    expect(await db.getAsset(`${WS}::b/assets/a.png`)).toBeDefined();
  });
});
