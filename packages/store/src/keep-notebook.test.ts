import { beforeEach, describe, expect, it } from "vitest";
import type { TreeNode } from "@forkleaf/types";
import { MemoryDatabase } from "./memory-db";
import { NoteRepository } from "./note-repository";
import type { RemoteGateway } from "./ports";
import { SyncEngine } from "./sync-engine";

const WS = "octo/notes@main:";

describe("keeping the whole notebook on this device", () => {
  let files: Record<string, { content: string; sha: string; size?: number }>;
  let asked: string[][];
  let reads: string[];
  let db: MemoryDatabase;
  let notes: NoteRepository;
  let duringRead: () => Promise<void>;

  const tree = (): TreeNode[] =>
    Object.entries(files).map(([path, { sha, size }]) => ({
      path,
      name: path,
      kind: "file",
      sha,
      ...(size ? { size } : {}),
    }));

  beforeEach(() => {
    files = {
      "a.md": { content: "---\ntitle: First\n---\n\n# A\n\nSee [[b]].\n", sha: "a1" },
      "b.md": { content: "# B\n", sha: "b1" },
      "board.canvas": { content: '{"nodes":[]}', sha: "c1" },
      "paper.pdf": { content: "%PDF", sha: "p1" },
    };
    asked = [];
    reads = [];
    duringRead = async () => undefined;
    db = new MemoryDatabase();
    const gateway: RemoteGateway = {
      listTree: async () => tree(),
      listAllPaths: async () => Object.keys(files),
      readFile: async (_ws, path) => {
        reads.push(path);
        return files[path] ?? null;
      },
      readBlobs: async (_ws, shas) => {
        asked.push([...shas]);
        await duringRead();
        return Object.fromEntries(
          Object.values(files)
            .filter((file) => shas.includes(file.sha))
            .map((file) => [file.sha, file.content]),
        );
      },
      commit: async () => ({ sha: "c", blobShas: {}, squashed: false }),
    };
    notes = new NoteRepository({ db, gateway, sync: new SyncEngine({ db, gateway }) });
  });

  it("stores every note and canvas in one request, and nothing else", async () => {
    const seen: number[] = [];
    const changed = await notes.keepNotebook(WS, tree(), { onProgress: (here) => seen.push(here) });

    expect(changed).toBe(3);
    expect(asked).toEqual([["a1", "b1", "c1"]]);
    expect(seen).toEqual([0, 3]);
    const a = await db.getNote(`${WS}::a.md`);
    expect(a).toMatchObject({ baseSha: "a1", dirty: false, frontmatter: { title: "First" } });
    expect(await db.getNote(`${WS}::paper.pdf`)).toBeFalsy();
  });

  it("asks for nothing the second time", async () => {
    await notes.keepNotebook(WS, tree());
    expect(await notes.keepNotebook(WS, tree())).toBe(0);
    expect(asked).toHaveLength(1);
    expect(reads).toEqual([]);
  });

  it("never writes over what was typed, even while the answer is on its way", async () => {
    duringRead = async () => {
      const opened = await notes.openNote(WS, "b.md");
      await notes.saveNote(opened, "# B\n\nmine\n");
    };
    await notes.keepNotebook(WS, tree());

    expect(await db.getNote(`${WS}::b.md`)).toMatchObject({
      content: "# B\n\nmine\n",
      dirty: true,
    });
  });

  it("brings what changed elsewhere, but not under a note that is open", async () => {
    await notes.keepNotebook(WS, tree());
    files["a.md"] = { content: "# A\n\nnewer\n", sha: "a2" };
    files["b.md"] = { content: "# B\n\nnewer\n", sha: "b2" };

    expect(await notes.keepNotebook(WS, tree(), { busy: (path) => path === "b.md" })).toBe(1);
    expect((await db.getNote(`${WS}::a.md`))?.baseSha).toBe("a2");
    expect((await db.getNote(`${WS}::b.md`))?.baseSha).toBe("b1");
  });

  it("does not go back to an older text for a tree that lags behind", async () => {
    const old = tree();
    files["a.md"] = { content: "# A\n\nnewer\n", sha: "a2" };
    await notes.openNote(WS, "a.md");
    await notes.keepNotebook(WS, old);
    await notes.keepNotebook(WS, old);

    expect((await db.getNote(`${WS}::a.md`))?.baseSha).toBe("a2");
    expect(reads).toEqual(["a.md", "a.md"]);
  });

  it("leaves very long files out and stops when told to", async () => {
    files["log.md"] = { content: "x", sha: "l1", size: 900_000 };
    await notes.keepNotebook(WS, tree());
    expect(asked.flat()).not.toContain("l1");

    await db.deleteNote(`${WS}::a.md`);
    const stop = new AbortController();
    stop.abort();
    expect(await notes.keepNotebook(WS, tree(), { signal: stop.signal })).toBe(0);
    expect(asked).toHaveLength(1);
  });

  it("updates a link in a note nobody has opened", async () => {
    // No heading: a link that still finds its note by title is left alone.
    files["b.md"] = { content: "just text\n", sha: "b1" };
    await notes.keepNotebook(WS, tree());
    const renamed = await notes.renameNote(await notes.openNote(WS, "b.md"), "Heap.md");
    await notes.retargetLinks(WS, new Map([["b.md", renamed.path]]), ["a.md", "Heap.md"]);

    expect((await db.getNote(`${WS}::a.md`))?.content).toContain("[[Heap]]");
  });
});
