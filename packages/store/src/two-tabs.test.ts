import { afterEach, describe, expect, it } from "vitest";
import type { Note } from "@forkleaf/types";
import { MemoryDatabase } from "./memory-db";
import { NoteRepository } from "./note-repository";
import type { RemoteCommitInput, RemoteGateway } from "./ports";
import { SyncEngine } from "./sync-engine";
import { TabChannel } from "./tab-channel";

/**
 * Two tabs, one browser: one database, two engines, each with its own channel.
 */
const WS = "octo/notes@main:";
const note = (path: string, content = path): Note => ({
  id: `${WS}::${path}`,
  workspaceId: WS,
  path,
  content,
  frontmatter: {},
  baseSha: null,
  updatedAt: null,
  dirty: true,
});
const settle = () => new Promise((done) => setTimeout(done, 20));

class Remote implements RemoteGateway {
  files = new Map<string, { content: string; sha: string }>();
  commits: RemoteCommitInput[] = [];
  /** Runs while a commit is on its way, which is when people keep typing. */
  during: () => Promise<void> = async () => undefined;
  private count = 0;
  listTree = async () => [];
  listAllPaths = async () => [...this.files.keys()];
  readFile = async (_: string, path: string) => this.files.get(path) ?? null;
  commit = async (input: RemoteCommitInput) => {
    this.commits.push(structuredClone(input));
    const during = this.during;
    this.during = async () => undefined;
    await during();
    const blobShas: Record<string, string> = {};
    for (const change of input.changes) {
      if (change.op !== "upsert") this.files.delete(change.path);
      if (change.op === "delete") continue;
      const path = change.toPath ?? change.path;
      const sha = `sha-${(this.count += 1)}`;
      this.files.set(path, { content: change.content ?? "", sha });
      blobShas[path] = sha;
    }
    return { sha: "c", blobShas, squashed: false };
  };
}

const channels: TabChannel[] = [];
afterEach(() => channels.splice(0).forEach((channel) => channel.close()));

function tab(db: MemoryDatabase, gateway: RemoteGateway) {
  const channel = new TabChannel(`two-tabs-${process.pid}`);
  channels.push(channel);
  const sync = new SyncEngine({ db, gateway, channel, mode: "manual" });
  return { sync, notes: new NoteRepository({ db, gateway, sync }) };
}

describe("two tabs", () => {
  it("do not throw away what the other has queued", async () => {
    const db = new MemoryDatabase();
    const remote = new Remote();
    const [one, two] = [tab(db, remote), tab(db, remote)];
    await one.sync.start();
    await two.sync.start();

    await one.sync.recordUpsert(note("one.md"), "one");
    await two.sync.recordUpsert(note("two.md"), "two");
    await settle();

    expect((await db.listQueue()).map((change) => change.path).sort()).toEqual([
      "one.md",
      "two.md",
    ]);
    expect(one.sync.state.pendingCount).toBe(2);
  });

  it("push an edit once between them", async () => {
    const db = new MemoryDatabase();
    const remote = new Remote();
    const [one, two] = [tab(db, remote), tab(db, remote)];
    await one.sync.recordUpsert(note("one.md"), "one");
    await settle();

    await one.sync.flushNow();
    await two.sync.flushNow();

    expect(remote.commits).toHaveLength(1);
    expect(two.sync.state.conflicts).toEqual([]);
  });

  it("write only what changed, however long the queue is", async () => {
    const db = new MemoryDatabase();
    const { sync } = tab(db, new Remote());
    let writes = 0;
    const put = db.putQueueItem.bind(db);
    db.putQueueItem = async (item) => {
      writes += 1;
      return put(item);
    };
    for (let n = 0; n < 50; n += 1) await sync.recordUpsert(note(`${n}.md`), "text");
    expect(writes).toBe(50);
  });
});

describe("typing while a commit is being sent", () => {
  it("keeps the later words queued, and sends them next", async () => {
    const db = new MemoryDatabase();
    const remote = new Remote();
    const { sync, notes } = tab(db, remote);
    const first = await notes.saveNote({ ...note("a.md"), content: "" }, "first");
    remote.during = async () => {
      await new Promise((done) => setTimeout(done, 3));
      await notes.saveNote(first, "first and second");
    };

    await sync.flushNow();
    expect(sync.state.pendingCount).toBe(1);
    expect(await db.getNote(first.id)).toMatchObject({ content: "first and second", dirty: true });

    await sync.flushNow();
    expect(remote.files.get("a.md")?.content).toContain("first and second");
    expect(sync.state.conflicts).toEqual([]);
    expect(await db.getNote(first.id)).toMatchObject({ dirty: false });
  });

  it("does not leave a new note under its old name when it is renamed meanwhile", async () => {
    const db = new MemoryDatabase();
    const remote = new Remote();
    const { sync, notes } = tab(db, remote);
    const first = await notes.saveNote({ ...note("a.md"), content: "" }, "text");
    remote.during = async () => void (await notes.renameNote(first, "b.md"));

    await sync.flushNow();
    await sync.flushNow();
    expect([...remote.files.keys()]).toEqual(["b.md"]);
  });
});
