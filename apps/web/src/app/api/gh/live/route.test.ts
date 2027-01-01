import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getRepo = vi.fn();
let session: { token: string; user: { login: string } } | null = {
  token: "t",
  user: { login: "me" },
};

vi.mock("@/lib/session", () => ({
  getSession: () => Promise.resolve(session),
  getLiveSession: () => Promise.resolve(session),
  clearSessionCookie: () => Promise.resolve(),
  endCurrentSession: () => Promise.resolve(),
}));

vi.mock("@forkleaf/github-client", async () => {
  const actual =
    await vi.importActual<typeof import("@forkleaf/github-client")>("@forkleaf/github-client");
  return {
    ...actual,
    GitHubClient: class {
      getRepo = getRepo;
    },
  };
});

const { GET } = await import("./route");
const { resetMemoryStore, sharedStore } = await import("@/lib/shared-store");
const { activityKey } = await import("@/lib/live-activity");

beforeEach(() => {
  vi.stubEnv("GITHUB_WEBHOOK_SECRET", "s");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("KV_REST_API_URL", "");
  session = { token: "t", user: { login: "me" } };
  getRepo.mockResolvedValue({ fullName: "me/notes" });
  resetMemoryStore();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

const ask = (query: string) => GET(new Request(`http://localhost/api/gh/live${query}`) as never);

describe("GET /api/gh/live", () => {
  it("answers at once with where the log stands, rather than holding on", async () => {
    await sharedStore().append(activityKey("me", "notes"), { n: 1 }, 50, 60_000);
    const response = await ask("?owner=me&repo=notes");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ version: 1, entries: [] });
  });

  it("gives what happened since the version the browser names", async () => {
    const store = sharedStore();
    await store.append(activityKey("me", "notes"), { n: 1 }, 50, 60_000);
    await store.append(activityKey("me", "notes"), { n: 2 }, 50, 60_000);
    expect(await (await ask("?owner=me&repo=notes&since=1")).json()).toEqual({
      version: 2,
      entries: [{ v: 2, n: 2 }],
    });
  });

  it("tells the browser to stop asking when this server has no webhooks", async () => {
    vi.stubEnv("GITHUB_WEBHOOK_SECRET", "");
    expect((await ask("?owner=me&repo=notes")).status).toBe(204);
  });

  it("asks GitHub who may read it once, not every time", async () => {
    session = { token: "once", user: { login: "me" } };
    await ask("?owner=me&repo=notes");
    await ask("?owner=me&repo=notes");
    expect(getRepo).toHaveBeenCalledTimes(1);

    // Another repository, and another sign-in, are other questions.
    await ask("?owner=me&repo=other");
    session = { token: "another", user: { login: "me" } };
    await ask("?owner=me&repo=notes");
    expect(getRepo).toHaveBeenCalledTimes(3);
  });

  it("asks GitHub again after a few minutes, so lost access is noticed", async () => {
    session = { token: "revoked", user: { login: "me" } };
    expect((await ask("?owner=me&repo=notes")).status).toBe(200);
    getRepo.mockResolvedValue(null);
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 5 * 60_000 + 1);
    expect((await ask("?owner=me&repo=notes")).status).toBe(404);
    vi.restoreAllMocks();
  });

  it("is only for somebody who can read the repository", async () => {
    session = { token: "stranger", user: { login: "them" } };
    getRepo.mockResolvedValue(null);
    expect((await ask("?owner=me&repo=notes")).status).toBe(404);
    // A refusal is never remembered as permission.
    expect((await ask("?owner=me&repo=notes")).status).toBe(404);

    session = null;
    expect((await ask("?owner=me&repo=notes")).status).toBe(401);
  });

  it("refuses a name that would change the upstream address", async () => {
    expect((await ask("?owner=me&repo=..")).status).toBe(400);
    expect(getRepo).not.toHaveBeenCalled();
  });
});
