import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryDatabase } from "@forkleaf/store";
import { workspaceId, type RepoRef, type Workspace } from "@forkleaf/types";
import { GitHubGateway } from "./gateway";
import {
  idForRepository,
  moveStoredNames,
  saveRepositoryRename,
  withRepositoryRenamed,
} from "./repository-rename";

const FROM = { owner: "me", repo: "old" };
const TO = { owner: "me", repo: "new" };

function connected(ref: Partial<RepoRef> = {}): Workspace {
  const repo: RepoRef = { ...FROM, branch: "main", directory: "", ...ref };
  return {
    id: workspaceId(repo),
    name: repo.repo,
    repo,
    isDefault: false,
    isLocal: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    lastOpenedAt: "2026-01-01T00:00:00.000Z",
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("a renamed repository", () => {
  it("changes its name and keeps the id its notes are filed under", () => {
    const after = withRepositoryRenamed(connected(), FROM, TO);
    expect(after).toMatchObject({ id: "me/old@main:", name: "new", repo: { repo: "new" } });
  });

  it("leaves every other repository alone", () => {
    const other = connected({ repo: "old-site" });
    expect(withRepositoryRenamed(other, FROM, TO)).toBe(other);
  });

  it("follows the repository pages are published to", () => {
    const site = { ...FROM, branch: "main", directory: "" };
    const after = withRepositoryRenamed(
      { ...connected({ repo: "notes" }), publishRepo: site },
      FROM,
      TO,
    );
    expect(after.repo.repo).toBe("notes");
    expect(after.publishRepo?.repo).toBe("new");
  });

  it("is stored for every branch, with its sync setting", async () => {
    const db = new MemoryDatabase();
    await db.putWorkspace(connected());
    await db.putWorkspace(connected({ branch: "draft" }));
    await db.putMeta("syncPreference:me/old", { mode: "manual", intervalMinutes: 5 });

    await saveRepositoryRename(db, FROM, TO);

    expect((await db.listWorkspaces()).map((w) => w.repo.repo)).toEqual(["new", "new"]);
    expect(await db.getMeta("syncPreference:me/new")).toMatchObject({ mode: "manual" });
  });

  it("takes its browser settings along, and only its own", () => {
    const held = new Map([
      ["forkleaf:book-comments:me/old:guide", "a"],
      ["forkleaf:conversation-seen:me/old#4", "b"],
      ["forkleaf:notify:me/old", "c"],
      ["forkleaf:freshness-dismissed:me/old@main:", "d"],
      ["forkleaf:garden:me/old-site:guide", "e"],
    ]);
    const storage = {
      get length() {
        return held.size;
      },
      key: (index: number) => [...held.keys()][index] ?? null,
      getItem: (key: string) => held.get(key) ?? null,
      setItem: (key: string, value: string) => void held.set(key, value),
      removeItem: (key: string) => void held.delete(key),
    } as unknown as Storage;

    moveStoredNames(storage, FROM, TO);

    expect(Object.fromEntries(held)).toEqual({
      "forkleaf:book-comments:me/new:guide": "a",
      "forkleaf:conversation-seen:me/new#4": "b",
      "forkleaf:notify:me/new": "c",
      "forkleaf:freshness-dismissed:me/old@main:": "d",
      "forkleaf:garden:me/old-site:guide": "e",
    });
  });
});

describe("idForRepository", () => {
  const renamed = withRepositoryRenamed(connected(), FROM, TO);

  it("finds a renamed repository instead of listing it twice", () => {
    expect(idForRepository(renamed.repo, [renamed])).toBe("me/old@main:");
  });

  it("does not give a new repository the notes of the one that had its name", () => {
    expect(idForRepository(connected().repo, [renamed])).toBe("me/old@main:~2");
  });

  it("spells the id from the name otherwise", () => {
    expect(idForRepository({ ...renamed.repo, branch: "draft" }, [renamed])).toBe("me/new@draft:");
  });
});

describe("GitHubGateway", () => {
  it("reports a rename once and asks by the new name from then on", async () => {
    const asked: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const repo = new URL(url, "http://x").searchParams.get("repo")!;
        asked.push(repo);
        return Response.json({
          version: "a",
          unchanged: true,
          ...(repo === "old" ? { renamed: TO } : {}),
        });
      }),
    );
    const gateway = new GitHubGateway();
    gateway.onRenamed = vi.fn();
    gateway.register(connected());

    await Promise.all([
      gateway.listTreeSince("me/old@main:", "a"),
      gateway.listTreeSince("me/old@main:", "a"),
    ]);
    await gateway.listTreeSince("me/old@main:", "a");

    expect(gateway.onRenamed).toHaveBeenCalledTimes(1);
    expect(asked).toEqual(["old", "old", "new"]);
  });
});
