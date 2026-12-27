// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryDatabase, TabChannel } from "@forkleaf/store";
import type { Note, Workspace } from "@forkleaf/types";

/** GitHub, answering only when a test says so. */
const files = new Map<string, { resolve: (content: string, sha?: string) => void }>();
let db: MemoryDatabase;

vi.mock("@/lib/gateway", async (original) => {
  const actual = await original<typeof import("@/lib/gateway")>();
  class SlowGateway {
    register() {}
    unregister() {}
    listTree = async () => [];
    listAllPaths = async () => [];
    commit = async () => ({ sha: "c", blobShas: { "a.md": "sent" }, squashed: false });
    readFile = (_id: string, path: string) =>
      new Promise((done) => {
        files.set(path, { resolve: (content, sha = `new-${path}`) => done({ content, sha }) });
      });
  }
  return {
    ...actual,
    GitHubGateway: SlowGateway,
    fetchSession: async () => ({
      mode: "github",
      user: { id: 1, login: "octo", name: null, avatarUrl: "" },
      githubAvailable: true,
    }),
  };
});
vi.mock("@forkleaf/store", async (original) => ({
  ...(await original<typeof import("@forkleaf/store")>()),
  openLocalDatabase: async () => ({ db, status: "ready" }),
}));

/** jsdom has no canvas, so what comes back is simply something that fits. */
const shrinkImage = vi.hoisted(() => vi.fn());
vi.mock("@/lib/shrink-image", async (original) => ({
  ...(await original<typeof import("@/lib/shrink-image")>()),
  shrinkImage,
}));

import { setResizesPictures } from "@/lib/resize-pictures";
import { useNotebook } from "./useNotebook";

const WS = "octo/notes@main:";
const workspace = {
  id: WS,
  name: "notes",
  repo: { owner: "octo", repo: "notes", branch: "main", directory: "" },
  isDefault: true,
  isLocal: false,
  createdAt: "2025-01-01T00:00:00.000Z",
  lastOpenedAt: "2025-01-01T00:00:00.000Z",
} as Workspace;
const saved = (path: string): Note => ({
  id: `${WS}::${path}`,
  workspaceId: WS,
  path,
  content: `saved ${path}`,
  frontmatter: {},
  baseSha: "old",
  updatedAt: null,
  dirty: false,
});

beforeEach(async () => {
  files.clear();
  db = new MemoryDatabase();
  await db.putWorkspace(workspace);
  await db.putMeta("activeWorkspace", WS);
});
afterEach(cleanup);

async function start() {
  const view = renderHook(() => useNotebook());
  await waitFor(() => expect(view.result.current.treeFor).toBe(WS));
  return view.result;
}
const answer = async (path: string, content: string, sha?: string) => {
  await waitFor(() => expect(files.has(path)).toBe(true));
  await act(async () => files.get(path)!.resolve(content, sha));
};

describe("opening a note", () => {
  it("shows the saved copy before GitHub has answered, then the newer one", async () => {
    await db.putNote(saved("a.md"));
    const notebook = await start();

    await act(() => notebook.current.openNote("a.md"));
    expect(notebook.current.note?.content).toBe("saved a.md");

    await answer("a.md", "newer");
    await waitFor(() => expect(notebook.current.note?.content).toBe("newer"));
  });

  it("keeps what was typed while GitHub was answering", async () => {
    await db.putNote(saved("a.md"));
    const notebook = await start();

    await act(() => notebook.current.openNote("a.md"));
    await act(() => notebook.current.saveNote("typed"));
    await answer("a.md", "newer");

    expect(notebook.current.note?.content).toBe("typed");
    expect((await db.getNote(`${WS}::a.md`))?.content).toBe("typed");
  });

  it("stays on the note clicked last when an earlier one arrives late", async () => {
    await db.putNote(saved("b.md"));
    const notebook = await start();

    act(() => void notebook.current.openNote("slow.md"));
    await waitFor(() => expect(notebook.current.opening).toBe("slow.md"));
    await act(() => notebook.current.openNote("b.md"));
    await answer("slow.md", "late");

    expect(notebook.current.note?.path).toBe("b.md");
    expect(notebook.current.opening).toBeNull();
  });

  // What a PDF covering the note listens for: clicking the note behind it does
  // not change which note is active.
  it("counts asking for the note that is already open", async () => {
    await db.putNote(saved("a.md"));
    const notebook = await start();

    await act(() => notebook.current.openNote("a.md"));
    const before = notebook.current.showRequests;
    await act(() => notebook.current.openNote("a.md"));

    expect(notebook.current.showRequests).toBe(before + 1);
  });
});

describe("a save that reached GitHub", () => {
  it("is no longer marked unsaved, so later changes from elsewhere come in", async () => {
    await db.putNote(saved("a.md"));
    const notebook = await start();
    await act(() => notebook.current.openNote("a.md"));
    await answer("a.md", "saved a.md");
    await act(() => notebook.current.saveNote("typed"));
    expect(notebook.current.note?.dirty).toBe(true);

    files.clear();
    act(() => void notebook.current.syncNow());
    await answer("a.md", "saved a.md");
    await waitFor(() => expect(notebook.current.note?.dirty).toBe(false));
    expect(notebook.current.note).toMatchObject({ content: "typed", baseSha: "sent" });
  });
});

describe("a save the browser refuses", () => {
  it("says so, keeps the text, and clears once it lands", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await db.putNote(saved("a.md"));
    const notebook = await start();
    await act(() => notebook.current.openNote("a.md"));

    const put = vi
      .spyOn(db, "putNote")
      .mockRejectedValue(Object.assign(new Error("full"), { name: "QuotaExceededError" }));
    await act(() => notebook.current.saveNote("typed"));

    expect(notebook.current.unsaved).toEqual([
      { path: "a.md", reason: expect.stringContaining("run out of storage") },
    ]);
    expect(notebook.current.note?.content).toBe("typed");

    // Closing now would lose it, so the browser is asked to check first.
    const leaving = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);

    put.mockRestore();
    await act(() => notebook.current.retryUnsaved());
    expect(notebook.current.unsaved).toEqual([]);
    expect((await db.getNote(`${WS}::a.md`))?.content).toBe("typed");
    // Its own earlier text is not mistaken for another tab's.
    expect(await db.listNotes(WS)).toHaveLength(1);
  });
});

describe("the same notebook in another tab", () => {
  const other = () => new TabChannel();
  afterEach(() => vi.restoreAllMocks());

  it("shows what was saved over there", async () => {
    await db.putNote(saved("a.md"));
    const notebook = await start();
    await act(() => notebook.current.openNote("a.md"));

    await db.putNote({ ...saved("a.md"), content: "from the other tab", dirty: true });
    const tab = other();
    tab.post({ type: "notes-changed", workspaceId: WS, paths: ["a.md"] });
    await waitFor(() => expect(notebook.current.note?.content).toBe("from the other tab"));
    tab.close();
  });

  it("keeps up with two saves in quick succession, and makes no copy after", async () => {
    await db.putNote(saved("a.md"));
    const notebook = await start();
    await act(() => notebook.current.openNote("a.md"));

    // Both are read before either is on screen.
    const answers = ["one", "one two"].map((content) => ({
      ...saved("a.md"),
      content,
      dirty: true,
    }));
    await db.putNote(answers[1]!);
    const read = vi.spyOn(db, "getNote");
    for (const stored of answers) read.mockResolvedValueOnce(stored);
    const tab = other();
    await act(async () => {
      for (const _ of answers) {
        tab.post({ type: "notes-changed", workspaceId: WS, paths: ["a.md"] });
      }
      await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    });
    await waitFor(() => expect(notebook.current.note?.content).toBe("one two"));

    await act(() => notebook.current.saveNote("one two three"));
    expect(await db.listNotes(WS)).toHaveLength(1);
    tab.close();
  });

  it("closes a note that was deleted over there, so typing cannot bring it back", async () => {
    await db.putNote(saved("a.md"));
    const notebook = await start();
    await act(() => notebook.current.openNote("a.md"));

    await db.deleteNote(`${WS}::a.md`);
    const tab = other();
    tab.post({ type: "notes-changed", workspaceId: WS, paths: ["a.md"], structure: true });
    await waitFor(() => expect(notebook.current.note).toBeNull());
    expect(notebook.current.error).toContain("another tab");
    tab.close();
  });

  it("keeps both versions when they were typed at the same moment", async () => {
    await db.putNote(saved("a.md"));
    const notebook = await start();
    await act(() => notebook.current.openNote("a.md"));

    // Stored by the other tab, whose message has not arrived.
    await db.putNote({ ...saved("a.md"), content: "theirs", dirty: true });
    await act(() => notebook.current.saveNote("mine"));

    expect((await db.getNote(`${WS}::a.md`))?.content).toBe("mine");
    expect((await db.getNote(`${WS}::a (other tab).md`))?.content).toBe("theirs");

    // Once is enough: the next keystroke makes no further copy.
    await act(() => notebook.current.saveNote("mine too"));
    expect(await db.listNotes(WS)).toHaveLength(2);
  });
});

describe("coming back to the window while writing", () => {
  const blankLine = (text: string) => `---\ntitle: A\n---\n\n${text}`;
  const copies = async () => (await db.listNotes(WS)).filter((note) => note.path.includes("other"));

  /** A note written here and sent, then a look for news with two notes open. */
  const lookingForNews = async () => {
    await db.putNote(saved("a.md"));
    await db.putNote(saved("b.md"));
    const notebook = await start();
    await act(() => notebook.current.openNote("b.md"));
    await answer("b.md", "saved b.md");
    await act(() => notebook.current.openNote("a.md"));
    await answer("a.md", "saved a.md");

    await act(() => notebook.current.saveNote("# A\n"));
    files.clear();
    act(() => void notebook.current.syncNow());
    await answer("a.md", "saved a.md");
    await waitFor(() => expect(notebook.current.note?.dirty).toBe(false));

    files.clear();
    act(() => void window.dispatchEvent(new Event("focus")));
    await waitFor(() => expect(files.size).toBe(2));
    return notebook;
  };

  it("does not take its own note, read back from GitHub, for another tab's", async () => {
    const notebook = await lookingForNews();
    // One note has been answered for and the other has not when text is pasted.
    await answer("a.md", blankLine("# A\n"), "sent");
    await act(() => notebook.current.saveNote("# A\n\nPasted"));

    expect(await copies()).toEqual([]);
    expect(notebook.current.error).toBeNull();
    expect((await db.getNote(`${WS}::a.md`))?.content).toBe("# A\n\nPasted");
  });

  it("asks which to keep when somebody really did change it on GitHub", async () => {
    const notebook = await lookingForNews();
    await answer("a.md", blankLine("# A\n\nTheirs\n"), "theirs");
    await act(() => notebook.current.saveNote("# A\n\nMine"));

    expect(await copies()).toEqual([]);
    files.clear();
    act(() => void notebook.current.syncNow());
    await answer("a.md", blankLine("# A\n\nTheirs\n"), "theirs");
    await waitFor(() => expect(notebook.current.sync.conflicts).toHaveLength(1));
    expect((await db.getNote(`${WS}::a.md`))?.content).toBe("# A\n\nMine");
  });
});

describe("switching branches", () => {
  it("comes back to the same note, as it is on the other branch", async () => {
    await db.putNote(saved("a.md"));
    const notebook = await start();
    await act(() => notebook.current.openNote("a.md"));
    await answer("a.md", "on main");
    act(() => notebook.current.togglePinned("a.md"));
    act(() => notebook.current.toggleLocked("a.md"));
    files.clear();

    await act(() => notebook.current.switchBranch("draft"));
    await answer("a.md", "on the draft");
    await waitFor(() => expect(notebook.current.note?.content).toBe("on the draft"));
    expect(notebook.current.activeWorkspace?.repo.branch).toBe("draft");
    expect(notebook.current.pinnedPaths).toEqual(["a.md"]);
    expect(notebook.current.lockedPaths).toEqual(["a.md"]);
  });
});

describe("renaming a note", () => {
  it("brings links in other notes along, on screen and in storage", async () => {
    await db.putNote(saved("old-name.md"));
    await db.putNote({ ...saved("a.md"), content: "See [[old name]]." });
    const notebook = await start();
    await act(() => notebook.current.openNote("a.md"));

    let changed = 0;
    await act(async () => {
      const note = (await db.getNote(`${WS}::old-name.md`))!;
      changed = await notebook.current.renameNote(note, "new-name.md");
    });

    expect(changed).toBe(1);
    expect(notebook.current.note?.content).toBe("See [[new-name]].");
    expect((await db.getNote(`${WS}::a.md`))?.content).toBe("See [[new-name]].");
  });
});

describe("coming back to a notebook", () => {
  it("shows saved tabs and the folders without waiting for GitHub", async () => {
    await db.putNote(saved("b.md"));
    await db.putMeta(`openNotes:${WS}`, ["a.md", "b.md"]);
    await db.putMeta(`activeNote:${WS}`, "b.md");

    const notebook = await start();
    expect(notebook.current.note?.content).toBe("saved b.md");

    await answer("b.md", "newer b");
    await answer("a.md", "first a");
    await waitFor(() =>
      expect(notebook.current.openNotes.map((note) => note.path)).toEqual(["a.md", "b.md"]),
    );
    expect(notebook.current.note?.content).toBe("newer b");
  });

  it("opens the last note once it arrives when there is no saved copy", async () => {
    await db.putMeta(`openNotes:${WS}`, ["a.md"]);
    const notebook = await start();
    expect(notebook.current.opening).toBe("a.md");

    await answer("a.md", "first a");
    await waitFor(() => expect(notebook.current.note?.path).toBe("a.md"));
    expect(notebook.current.opening).toBeNull();
  });
});

describe("a picture too big for GitHub", () => {
  const PATH = "assets/shot.png";
  const big = "A".repeat(3_300_000);

  beforeEach(async () => {
    setResizesPictures(true);
    URL.createObjectURL = () => "blob:picture";
    URL.revokeObjectURL = () => {};
    shrinkImage.mockReset().mockResolvedValue({
      blob: new Blob(["small"], { type: "image/png" }),
      mediaType: "image/png",
      width: 10,
      height: 10,
      scale: 0.5,
    });
  });
  afterEach(() => setResizesPictures(true));

  /** One left over from before, already given up on. */
  async function stuck() {
    await db.putAsset({
      id: `${WS}::${PATH}`,
      workspaceId: WS,
      path: PATH,
      mimeType: "image/png",
      data: big,
      createdAt: "2025-01-01T00:00:00.000Z",
      pushed: false,
    });
    await db.putQueueItem({
      id: `${WS}::${PATH}`,
      workspaceId: WS,
      path: PATH,
      op: "upsert",
      content: big,
      encoding: "base64",
      baseSha: null,
      queuedAt: "2025-01-01T00:00:00.000Z",
      attempts: 1,
      blocked: true,
    });
  }

  it("is resized and let go when it was already stuck", async () => {
    await stuck();
    const notebook = await start();

    await waitFor(() =>
      expect(notebook.current.sync.unpushed.some((change) => change.tooLarge)).toBe(false),
    );
    expect(notebook.current.sync.blockedCount).toBe(0);
    expect((await db.getAsset(`${WS}::${PATH}`))?.data).toBe(btoa("small"));
    expect(shrinkImage).toHaveBeenCalledTimes(1);
  });

  it("waits to be asked when that is switched off, then goes once it is on", async () => {
    setResizesPictures(false);
    await stuck();
    const notebook = await start();
    await waitFor(() => expect(notebook.current.sync.unpushed).toHaveLength(1));
    expect(shrinkImage).not.toHaveBeenCalled();

    act(() => setResizesPictures(true));
    await waitFor(() =>
      expect(notebook.current.sync.unpushed.some((change) => change.tooLarge)).toBe(false),
    );
  });

  it("is tried once when it cannot be made to fit, and stays listed", async () => {
    shrinkImage.mockRejectedValue(new Error("no"));
    await stuck();
    const notebook = await start();
    await waitFor(() => expect(shrinkImage).toHaveBeenCalled());
    await act(() => notebook.current.saveNote("typed"));

    expect(shrinkImage).toHaveBeenCalledTimes(1);
    expect(notebook.current.sync.unpushed.some((change) => change.tooLarge)).toBe(true);
  });

  it("is made to fit as it is pasted, even over the size that used to be refused", async () => {
    const notebook = await start();
    const file = new File([new Uint8Array(4 * 1024 * 1024)], "shot.png", { type: "image/png" });

    await act(() => notebook.current.putAsset(PATH, file, false));
    expect((await db.getAsset(`${WS}::${PATH}`))?.data).toBe(btoa("small"));

    setResizesPictures(false);
    await expect(notebook.current.putAsset("assets/b.png", file, false)).rejects.toThrow(/3 MB/);
  });
});
