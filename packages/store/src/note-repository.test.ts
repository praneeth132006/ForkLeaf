import { describe, expect, it } from "vitest";
import type { TreeNode } from "@forkleaf/types";
import type { RemoteGateway } from "./ports";
import { MemoryDatabase } from "./memory-db";
import { NoteRepository, PathTakenError } from "./note-repository";
import { SyncEngine } from "./sync-engine";

/**
 * Opening a note is a read.
 *
 * The dashboard indexes a repository by opening every note in it, so anything
 * `openNote` writes is written across the whole library at once. Stamping the
 * current time on each one made a freshly connected repository report that all
 * 155 of its notes had been edited seconds ago, and made "recently edited" —
 * the dashboard's default order — meaningless.
 */

const WS = "octo/notes@main:";

function repository(files: Record<string, string>, allPaths?: string[], tree: TreeNode[] = []) {
  const db = new MemoryDatabase();
  const committed: { op: string; path: string; toPath?: string }[] = [];

  const gateway: RemoteGateway = {
    listTree: async () => tree,
    // What the repository actually holds, images included. Defaults to the
    // notes, so tests that do not care about images need say nothing.
    listAllPaths: async () => allPaths ?? Object.keys(files),
    readFile: async (_workspaceId, path) =>
      files[path] === undefined ? null : { content: files[path]!, sha: `sha-${path}` },
    commit: async (input) => {
      for (const change of input.changes) {
        committed.push({
          op: change.op,
          path: change.path,
          ...(change.toPath ? { toPath: change.toPath } : {}),
        });
      }
      return { sha: "c", blobShas: {}, squashed: false };
    },
  };

  const sync = new SyncEngine({ db, gateway });

  const notes = new NoteRepository({ db, gateway, sync });

  /** Everything queued for GitHub, whether or not it has flushed yet. */
  const queued = () =>
    sync.pendingFor(WS).map((change) => ({
      op: change.op,
      path: change.path,
      ...(change.toPath ? { toPath: change.toPath } : {}),
    }));

  return { db, notes, sync, committed, queued };
}

describe("openNote", () => {
  it("does not claim a note was edited just because it was read", async () => {
    const { notes } = repository({ "a.md": "# A\n\nbody\n" });

    const note = await notes.openNote(WS, "a.md");

    expect(note.updatedAt).toBeNull();
    expect(note.dirty).toBe(false);
    expect(note.content).toContain("body");
  });

  it("takes a date from the note's own frontmatter when it has one", async () => {
    const { notes } = repository({
      "a.md": "---\nupdated: 2025-03-04T10:00:00.000Z\n---\n\n# A\n",
    });

    const note = await notes.openNote(WS, "a.md");

    expect(note.updatedAt).toBe("2025-03-04T10:00:00.000Z");
  });

  it("falls back to the created date when there is no updated date", async () => {
    const { notes } = repository({
      "a.md": "---\ncreated: 2024-01-02T00:00:00.000Z\n---\n\n# A\n",
    });

    expect((await notes.openNote(WS, "a.md")).updatedAt).toBe("2024-01-02T00:00:00.000Z");
  });

  it("ignores an unparseable frontmatter date rather than passing it through", async () => {
    const { notes } = repository({ "a.md": "---\nupdated: last tuesday\n---\n\n# A\n" });

    expect((await notes.openNote(WS, "a.md")).updatedAt).toBeNull();
  });

  it("keeps the edit timestamp of a note that was actually edited here", async () => {
    const { db, notes } = repository({ "a.md": "# A\n\nremote\n" });

    await db.putNote({
      id: `${WS}::a.md`,
      workspaceId: WS,
      path: "a.md",
      content: "# A\n\nlocal\n",
      frontmatter: {},
      baseSha: "sha-before",
      updatedAt: "2025-06-01T12:00:00.000Z",
      dirty: false,
    });

    const note = await notes.openNote(WS, "a.md");

    // The remote content wins — the local copy was clean — but the fact that
    // this note was once edited here is not thrown away.
    expect(note.content).toContain("remote");
    expect(note.updatedAt).toBe("2025-06-01T12:00:00.000Z");
  });

  it("returns local edits untouched rather than pulling over them", async () => {
    const { db, notes } = repository({ "a.md": "# A\n\nremote\n" });

    await db.putNote({
      id: `${WS}::a.md`,
      workspaceId: WS,
      path: "a.md",
      content: "# A\n\nunsaved work\n",
      frontmatter: {},
      baseSha: "sha-a.md",
      updatedAt: "2025-06-01T12:00:00.000Z",
      dirty: true,
    });

    const note = await notes.openNote(WS, "a.md");

    expect(note.content).toContain("unsaved work");
    expect(note.updatedAt).toBe("2025-06-01T12:00:00.000Z");
  });

  it("hands over the saved copy without asking GitHub", async () => {
    const { notes } = repository({ "a.md": "# A\n" });
    expect(await notes.cachedNote(WS, "a.md")).toBeNull();

    await notes.openNote(WS, "a.md");
    expect((await notes.cachedNote(WS, "a.md"))?.content).toContain("# A");
  });

  it("keeps the note as it was written when GitHub still has the same file", async () => {
    const { db, notes } = repository({ "a.md": "---\ntitle: A\n---\n\n# A\n" });
    const mine = { ...(await notes.openNote(WS, "a.md")), content: "# A\n" };
    await db.putNote(mine);

    expect((await notes.openNote(WS, "a.md")).content).toBe("# A\n");
    expect(await db.getNote(mine.id)).toEqual(mine);
  });

  it("does not write over an edit made while GitHub was answering", async () => {
    const { db, notes } = repository({ "a.md": "# A\n\nremote\n" });
    const saved = await notes.openNote(WS, "a.md");

    // Typed after the request went out and before it came back.
    const reading = db.getNote.bind(db);
    let reads = 0;
    db.getNote = async (id) => {
      reads += 1;
      if (reads === 2) await db.putNote({ ...saved, content: "typed", dirty: true });
      return reading(id);
    };

    expect((await notes.openNote(WS, "a.md")).content).toBe("typed");
    expect((await reading(`${WS}::a.md`))?.content).toBe("typed");
  });
});

/**
 * Moving a note.
 *
 * Images are referenced relative to the note, which is what makes a note
 * render on github.com — and what makes moving the file break every one of
 * them unless the links move with it.
 */
describe("renameNote", () => {
  it("repoints relative images at the files they already named", async () => {
    const { notes, db } = repository({
      "SOC 101/Phishing/notes.md": "# Notes\n\n![shot](./assets/a.png)\n",
    });

    const opened = await notes.openNote(WS, "SOC 101/Phishing/notes.md");
    const moved = await notes.renameNote(opened, "OSINT/notes.md");

    expect(moved.content).toContain("![shot](../SOC%20101/Phishing/assets/a.png)");
    // And the copy that gets committed says the same thing.
    const stored = await db.getNote(`${WS}::OSINT/notes.md`);
    expect(stored?.content).toContain("../SOC%20101/Phishing/assets/a.png");
  });

  it("leaves a note renamed within its own folder untouched", async () => {
    const { notes } = repository({ "a/notes.md": "![shot](./assets/a.png)\n" });

    const opened = await notes.openNote(WS, "a/notes.md");
    const renamed = await notes.renameNote(opened, "a/better-name.md");

    expect(renamed.content).toContain("![shot](./assets/a.png)");
  });

  it("refuses the name of another note, and leaves both as they were", async () => {
    const { notes, db, queued } = repository({ "one.md": "First.\n", "two.md": "Second.\n" });
    const one = await notes.openNote(WS, "one.md");
    await notes.openNote(WS, "two.md");

    await expect(notes.renameNote(one, "Two.md")).rejects.toThrow(PathTakenError);

    expect((await db.getNote(`${WS}::one.md`))?.content).toContain("First.");
    expect((await db.getNote(`${WS}::two.md`))?.content).toContain("Second.");
    expect(queued()).toEqual([]);
  });

  it("refuses the name of a note this device has only seen in the tree", async () => {
    const { notes } = repository({ "one.md": "First.\n" });
    const one = await notes.openNote(WS, "one.md");

    await expect(
      notes.renameNote(one, "never-opened.md", { taken: ["one.md", "never-opened.md"] }),
    ).rejects.toThrow(/already a file/);
  });

  it("allows a rename that only changes capitals", async () => {
    const { notes } = repository({ "one.md": "First.\n" });
    const one = await notes.openNote(WS, "one.md");

    expect((await notes.renameNote(one, "One.md", { taken: ["one.md"] })).path).toBe("One.md");
  });

  it("does nothing when the name has not changed", async () => {
    const { notes, queued } = repository({ "one.md": "First.\n" });
    await notes.renameNote(await notes.openNote(WS, "one.md"), "one.md");
    expect(queued()).toEqual([]);
  });
});

describe("moving a folder onto another", () => {
  it("moves nothing when one file would be written over", async () => {
    const { notes, db, queued } = repository({
      "a/plan.md": "From a.\n",
      "a/other.md": "Other.\n",
      "b/plan.md": "From b.\n",
    });
    const known = ["a/plan.md", "a/other.md", "b/plan.md"];
    for (const path of known) await notes.openNote(WS, path);

    await expect(notes.moveFolderContents(WS, "a", "b", known)).rejects.toThrow(/b\/plan\.md/);

    expect((await db.getNote(`${WS}::b/plan.md`))?.content).toContain("From b.");
    expect(queued()).toEqual([]);
  });

  it("merges two folders that share no names, and changes a folder's capitals", async () => {
    const { notes, db } = repository({ "a/one.md": "One.\n", "b/two.md": "Two.\n" });
    await notes.moveFolderContents(WS, "a", "b", ["a/one.md", "b/two.md"]);
    expect(await db.getNote(`${WS}::b/one.md`)).toBeDefined();

    const other = repository({ "work/one.md": "One.\n" });
    await other.notes.moveFolderContents(WS, "work", "Work", ["work/one.md"]);
    expect(await other.db.getNote(`${WS}::Work/one.md`)).toBeDefined();
  });

  it("will not move a folder inside itself", async () => {
    const { notes } = repository({ "a/one.md": "One.\n" });
    await expect(notes.moveFolderContents(WS, "a", "a/b", ["a/one.md"])).rejects.toThrow(
      /inside itself/,
    );
  });
});

/**
 * The credit a note carries into its repository.
 *
 * GitHub renders frontmatter as a table above the document and linkifies a URL
 * in it. A bare domain is just text somebody would have to retype.
 */
describe("the generator stamp", () => {
  it("is a link, not a word", async () => {
    const { notes } = repository({});

    const note = await notes.createNote({
      workspaceId: WS,
      title: "A note",
      folder: "",
      existingPaths: [],
    });

    expect(note.frontmatter.generator).toBe("https://www.forkleaf.in");
  });
});

/**
 * Deleting, when GitHub will not answer.
 *
 * The failure this covers is the one people hit: a sign-in expires, the queue
 * stops draining, and from then on deleting a note did nothing whatsoever —
 * the delete needed to read the note first, the read was refused, and the
 * refusal was swallowed. Then the tree refreshed and put everything back.
 */
describe("deleting without being able to read", () => {
  const tree = [
    {
      path: "notes",
      name: "notes",
      kind: "folder" as const,
      children: [
        { path: "notes/a.md", name: "a.md", kind: "file" as const, sha: "sha-a" },
        { path: "notes/b.md", name: "b.md", kind: "file" as const, sha: "sha-b" },
      ],
    },
  ];

  function signedOut() {
    const db = new MemoryDatabase();
    const unauthorized = Object.assign(new Error("Bad credentials"), { code: "unauthorized" });

    const gateway: RemoteGateway = {
      listTree: async () => tree,
      listAllPaths: async () => {
        throw unauthorized;
      },
      readFile: async () => {
        throw unauthorized;
      },
      commit: async () => {
        throw unauthorized;
      },
    };

    const sync = new SyncEngine({ db, gateway, isOnline: () => false });
    return { db, sync, notes: new NoteRepository({ db, gateway, sync }) };
  }

  it("deletes a note it was never able to open", async () => {
    const { notes, sync } = signedOut();

    await notes.deletePath(WS, "notes/a.md", "sha-a");

    const queued = sync.pendingFor(WS);
    expect(queued).toHaveLength(1);
    expect(queued[0]!.op).toBe("delete");
    expect(queued[0]!.path).toBe("notes/a.md");
    expect(queued[0]!.baseSha).toBe("sha-a");
  });

  it("keeps the deleted note out of the tree until the deletion is pushed", async () => {
    const { notes } = signedOut();

    await notes.deletePath(WS, "notes/a.md", "sha-a");

    const shown = await notes.getTree(WS);
    const paths = shown.flatMap((node) => node.children ?? []).map((node) => node.path);
    expect(paths).toEqual(["notes/b.md"]);
  });

  it("drops a folder once every note in it is gone", async () => {
    const { notes } = signedOut();

    await notes.deletePath(WS, "notes/a.md", "sha-a");
    await notes.deletePath(WS, "notes/b.md", "sha-b");

    expect(await notes.getTree(WS)).toEqual([]);
  });
});

/**
 * Deleting and moving a folder.
 *
 * A folder holds the pictures its notes use, in an `assets` directory inside
 * it. The tree the sidebar is built from lists Markdown only — correctly, it
 * is a notebook — so acting on a folder from that tree acted on the notes and
 * nothing else.
 *
 * Deleting a folder therefore removed its notes and left the images sitting on
 * github.com in a directory nothing pointed at any more, and with no note left
 * inside it, nothing in the app could reach the folder to try again. Moving a
 * folder left the images behind at the old path in the same way.
 */
describe("deleting a folder", () => {
  const files = {
    "Python 101/Introduction/what-is-python.md": "# What\n\n![shot](assets/a.png)\n",
    "Python 101/Introduction/why-learn-python.md": "# Why\n",
  };
  const all = [...Object.keys(files), "Python 101/Introduction/assets/a.png"];

  it("takes the images with it, not just the notes", async () => {
    const { notes, queued } = repository(files, all);

    await notes.deleteFolderContents(WS, "Python 101/Introduction", Object.keys(files));

    expect(
      queued()
        .map((change) => change.path)
        .sort(),
    ).toEqual([
      "Python 101/Introduction/assets/a.png",
      "Python 101/Introduction/what-is-python.md",
      "Python 101/Introduction/why-learn-python.md",
    ]);
    expect(queued().every((change) => change.op === "delete")).toBe(true);
  });

  it("leaves everything outside the folder alone", async () => {
    const { notes, queued } = repository(files, [...all, "Python 101/Concepts/other.md"]);

    await notes.deleteFolderContents(WS, "Python 101/Introduction", Object.keys(files));

    expect(queued().some((change) => change.path.includes("Concepts"))).toBe(false);
  });

  it("still deletes what it can when the repository cannot be listed", async () => {
    // Offline, or a token that has expired. The listing failure is swallowed
    // and the notes it already knows about still go — along with the images
    // those notes link to, which `deleteNote` finds by reading the Markdown.
    // That path is why the listing is a supplement rather than the only way
    // an image gets cleaned up.
    const db = new MemoryDatabase();
    const gateway: RemoteGateway = {
      listTree: async () => [],
      listAllPaths: async () => {
        throw new Error("offline");
      },
      readFile: async (_workspaceId, path) =>
        (files as Record<string, string>)[path] === undefined
          ? null
          : { content: (files as Record<string, string>)[path]!, sha: `sha-${path}` },
      commit: async () => ({ sha: "c", blobShas: {}, squashed: false }),
    };
    const sync = new SyncEngine({ db, gateway });
    const notes = new NoteRepository({ db, gateway, sync });

    await notes.deleteFolderContents(WS, "Python 101/Introduction", Object.keys(files));

    expect(
      sync
        .pendingFor(WS)
        .map((change) => change.path)
        .sort(),
    ).toEqual([
      "Python 101/Introduction/assets/a.png",
      "Python 101/Introduction/what-is-python.md",
      "Python 101/Introduction/why-learn-python.md",
    ]);
  });

  it("removes an image no note links to, which only the listing can find", async () => {
    // The case the listing exists for: a screenshot pasted and then cut from
    // the note, or one whose link was broken. Nothing in any Markdown points
    // at it, so reading the notes will never turn it up.
    const orphan = "Python 101/Introduction/assets/orphan.png";
    const { notes, queued } = repository(files, [...all, orphan]);

    await notes.deleteFolderContents(WS, "Python 101/Introduction", Object.keys(files));

    expect(queued().map((change) => change.path)).toContain(orphan);
  });
});

describe("moving a folder", () => {
  const files = {
    "Introduction/what-is-python.md": "# What\n\n![shot](assets/a.png)\n",
  };
  const all = [...Object.keys(files), "Introduction/assets/a.png"];

  it("carries the images along with the notes", async () => {
    const { notes, queued } = repository(files, all);

    await notes.moveFolderContents(WS, "Introduction", "Python 101/Introduction", [
      "Introduction/what-is-python.md",
    ]);

    const image = queued().find((change) => change.path.endsWith("a.png"));
    expect(image).toEqual({
      op: "move",
      path: "Introduction/assets/a.png",
      toPath: "Python 101/Introduction/assets/a.png",
    });
  });

  it("moves an image without re-uploading it", async () => {
    // `move` carries no content: the commit reuses the blob already in the
    // repository. Re-reading a megabyte of screenshot to change its name is
    // the thing this op exists to avoid.
    const { notes, sync } = repository(files, all);

    await notes.moveFolderContents(WS, "Introduction", "Python 101/Introduction", [
      "Introduction/what-is-python.md",
    ]);

    const image = sync.pendingFor(WS).find((change) => change.path.endsWith("a.png"));
    expect(image?.content).toBeUndefined();
  });

  it("renames the notes, so their links are rewritten", async () => {
    const { notes, queued } = repository(files, all);

    await notes.moveFolderContents(WS, "Introduction", "Python 101/Introduction", [
      "Introduction/what-is-python.md",
    ]);

    const note = queued().find((change) => change.path.endsWith(".md"));
    expect(note?.op).toBe("rename");
    expect(note?.toPath).toBe("Python 101/Introduction/what-is-python.md");
  });

  /**
   * The bug this guards: a note's links are relative to where the note sits,
   * so moving one is normally accompanied by rewriting them. When the whole
   * folder moves, the pictures move with it — and rewriting then pointed every
   * image in the folder back at the folder's *old* path, which no longer
   * exists. Every picture in a renamed folder broke immediately, and the note
   * looked fine until somebody opened it.
   */
  it("leaves a link alone when what it points at is moving too", async () => {
    const { notes, sync } = repository(files, all);

    await notes.moveFolderContents(WS, "Introduction", "Python 101/Introduction", [
      "Introduction/what-is-python.md",
    ]);

    const note = sync.pendingFor(WS).find((change) => change.path.endsWith(".md"));
    expect(note?.content).toContain("![shot](assets/a.png)");
    expect(note?.content).not.toContain("Introduction/assets/a.png");
  });

  it("still repoints a link to something outside the folder", async () => {
    // That file did not move, and the note is now a level further away from
    // it, so this one does have to be rewritten.
    const outward = {
      "Introduction/what-is-python.md": "# What\n\n![logo](../shared/logo.png)\n",
    };
    const { notes, sync } = repository(outward, [...Object.keys(outward), "shared/logo.png"]);

    await notes.moveFolderContents(WS, "Introduction", "Python 101/Introduction", [
      "Introduction/what-is-python.md",
    ]);

    const note = sync.pendingFor(WS).find((change) => change.path.endsWith(".md"));
    expect(note?.content).toContain("![logo](../../shared/logo.png)");
  });

  /**
   * The other half of the same report: renaming a folder that held a paper
   * left the old folder on screen beside the new one, because the sidebar's
   * correction knew about renames and deletes but not about moves — and a
   * move is how everything that is not a note travels. Somebody then deleted
   * the "duplicate", which deleted the real files.
   */
  it("does not leave the old folder on screen holding the files that moved", async () => {
    const tree: TreeNode[] = [
      {
        kind: "folder",
        name: "Introduction",
        path: "Introduction",
        children: [
          { kind: "file", name: "what-is-python.md", path: "Introduction/what-is-python.md" },
          { kind: "file", name: "paper.pdf", path: "Introduction/paper.pdf" },
        ],
      },
    ];

    const { notes } = repository(files, [...all, "Introduction/paper.pdf"], tree);

    await notes.getTree(WS);
    await notes.moveFolderContents(WS, "Introduction", "Renamed", [
      "Introduction/what-is-python.md",
    ]);

    const shown = await notes.getTree(WS);
    expect(shown.map((node) => node.path)).toEqual(["Renamed"]);
    expect((shown[0]?.children ?? []).map((node) => node.path).sort()).toEqual([
      "Renamed/paper.pdf",
      "Renamed/what-is-python.md",
    ]);
  });
});

describe("setPublishTarget", () => {
  const NOTES = { owner: "octo", repo: "notes", branch: "main", directory: "" };
  const SITE = { owner: "octo", repo: "site", branch: "main", directory: "" };

  function workspace() {
    return {
      id: WS,
      name: "notes",
      repo: NOTES,
      isDefault: false,
      isLocal: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      lastOpenedAt: "2026-01-01T00:00:00.000Z",
    };
  }

  it("points a workspace's pages at another repository", async () => {
    const { notes, db } = repository({});
    await notes.addWorkspace(workspace());

    const updated = await notes.setPublishTarget(WS, SITE);

    expect(updated?.publishRepo).toEqual(SITE);
    expect((await db.getWorkspace(WS))?.publishRepo).toEqual(SITE);
  });

  it("clears the field entirely rather than storing a null", async () => {
    // A workspace never split and one un-split should be the same shape.
    const { notes, db } = repository({});
    await notes.addWorkspace({ ...workspace(), publishRepo: SITE });

    await notes.setPublishTarget(WS, null);
    const stored = await db.getWorkspace(WS);

    expect(stored).not.toBeUndefined();
    expect("publishRepo" in stored!).toBe(false);
  });

  it("leaves everything else about the workspace alone", async () => {
    const { notes } = repository({});
    await notes.addWorkspace(workspace());

    const updated = await notes.setPublishTarget(WS, SITE);

    expect(updated?.id).toBe(WS);
    expect(updated?.repo).toEqual(NOTES);
    expect(updated?.createdAt).toBe("2026-01-01T00:00:00.000Z");
  });

  it("does nothing for a workspace that is not there", async () => {
    const { notes } = repository({});
    await expect(notes.setPublishTarget("nope", SITE)).resolves.toBeNull();
  });
});

describe("files that are not markdown", () => {
  const blank = (path: string) => ({
    id: `${WS}::${path}`,
    workspaceId: WS,
    path,
    content: "",
    frontmatter: {},
    baseSha: null,
    updatedAt: null,
    dirty: true,
  });

  it("saves a canvas exactly as written, with nothing stamped on it", async () => {
    const { notes, sync } = repository({});
    const json = '{\n\t"nodes": [],\n\t"edges": []\n}\n';

    const saved = await notes.saveNote(blank("boards/Plan.canvas"), json);

    expect(saved.frontmatter).toEqual({});
    expect(saved.content).toBe(json);
    const [change] = sync.pendingFor(WS) as unknown as { path: string; content: string }[];
    expect(change).toMatchObject({ path: "boards/Plan.canvas", content: json });
  });

  it("opens a canvas without reading a --- line as front matter", async () => {
    const text = '---\nnot: front matter\n---\n{"nodes":[],"edges":[]}';
    const { notes } = repository({ "boards/B.canvas": text });

    const note = await notes.openNote(WS, "boards/B.canvas");

    expect(note.content).toBe(text);
    expect(note.frontmatter).toEqual({});
  });

  it("still stamps markdown notes", async () => {
    const { notes, sync } = repository({});

    const saved = await notes.saveNote(blank("a.md"), "# A\n");

    expect(saved.frontmatter.generator).toBeTruthy();
    const [change] = sync.pendingFor(WS) as unknown as { content: string }[];
    expect(change!.content.startsWith("---\n")).toBe(true);
  });
});
