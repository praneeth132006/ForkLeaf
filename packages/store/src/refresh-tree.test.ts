import { describe, expect, it, vi } from "vitest";
import type { TreeNode } from "@forkleaf/types";
import { MemoryDatabase } from "./memory-db";
import { NoteRepository } from "./note-repository";
import type { RemoteGateway } from "./ports";
import { SyncEngine } from "./sync-engine";

const WS = "octo/notes@main:";
const file = (path: string): TreeNode => ({ path, name: path, kind: "file", sha: `sha-${path}` });

function setup() {
  let version = "v1";
  let tree = [file("a.md")];
  const listTreeSince = vi.fn(async (_id: string, known: string | null) =>
    known === version ? { version, unchanged: true as const } : { version, tree },
  );
  const gateway = {
    listTree: async () => tree,
    listTreeSince,
    listAllPaths: async () => [],
    readFile: async () => null,
    commit: async () => ({ sha: "c", blobShas: {}, squashed: false }),
  } as RemoteGateway;
  const db = new MemoryDatabase();
  const open = () => new NoteRepository({ db, gateway, sync: new SyncEngine({ db, gateway }) });
  const push = (next: string, nodes: TreeNode[]) => ((version = next), (tree = nodes));
  return { db, open, push, listTreeSince };
}

/** Opens the tree and waits for the check for news behind it. */
const refreshed = (notes: NoteRepository) =>
  new Promise<TreeNode[]>((resolve) => void notes.getTree(WS, resolve));

describe("a tree kept with its version", () => {
  it("asks about the version it has, across visits, and keeps the same tree", async () => {
    const { db, open, listTreeSince } = setup();
    expect(await open().getTree(WS)).toEqual([file("a.md")]);
    expect((await db.getTreeRecord(WS))?.version).toBe("v1");

    const later = open();
    const first = await refreshed(later);
    const second = await refreshed(later);
    expect(listTreeSince.mock.calls.map(([, known]) => known)).toEqual([null, "v1", "v1"]);
    // The same object, which is what stops the sidebar being rebuilt.
    expect(second).toBe(first);
  });

  it("takes the new tree when the repository has moved on", async () => {
    const { db, open, push } = setup();
    const notes = open();
    await notes.getTree(WS);
    push("v2", [file("a.md"), file("b.md")]);
    expect(await refreshed(notes)).toHaveLength(2);
    expect((await db.getTreeRecord(WS))?.version).toBe("v2");
  });

  it("asks for everything when the cached tree has no version", async () => {
    const { db, open, listTreeSince } = setup();
    await db.putTreeCache(WS, [file("old.md")]);
    expect(await refreshed(open())).toEqual([file("a.md")]);
    expect(listTreeSince).toHaveBeenCalledWith(WS, null);
  });
});
