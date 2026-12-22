// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryDatabase } from "@forkleaf/store";
import type { Note, Workspace } from "@forkleaf/types";

/** GitHub, answering only when a test says so. */
const files = new Map<string, { resolve: (content: string) => void }>();
let db: MemoryDatabase;

vi.mock("@/lib/gateway", async (original) => {
  const actual = await original<typeof import("@/lib/gateway")>();
  class SlowGateway {
    register() {}
    unregister() {}
    listTree = async () => [];
    listAllPaths = async () => [];
    commit = async () => ({ sha: "c", blobShas: {}, squashed: false });
    readFile = (_id: string, path: string) =>
      new Promise((done) => {
        files.set(path, { resolve: (content) => done({ content, sha: `new-${path}` }) });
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
const answer = async (path: string, content: string) => {
  await waitFor(() => expect(files.has(path)).toBe(true));
  await act(async () => files.get(path)!.resolve(content));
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
