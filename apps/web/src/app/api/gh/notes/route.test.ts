import { afterEach, describe, expect, it, vi } from "vitest";

const readBlobs = vi.fn();

vi.mock("@/lib/session", () => ({
  getSession: () => Promise.resolve({ token: "t", user: { login: "me" } }),
  getLiveSession: () => Promise.resolve({ token: "t", user: { login: "me" } }),
}));

vi.mock("@forkleaf/github-client", async () => ({
  ...(await vi.importActual<typeof import("@forkleaf/github-client")>("@forkleaf/github-client")),
  GitHubClient: class {
    readBlobs = readBlobs;
  },
}));

const { POST } = await import("./route");

afterEach(() => vi.clearAllMocks());

const SHA = "a".repeat(40);

async function post(body: unknown) {
  const response = await POST(
    new Request("http://localhost/api/gh/notes", {
      method: "POST",
      body: JSON.stringify(body),
    }) as never,
  );
  return { status: response.status, body: await response.json() };
}

const REPO = { owner: "me", repo: "notes", branch: "main" };

describe("POST /api/gh/notes", () => {
  it("answers with the text of each note asked for", async () => {
    readBlobs.mockResolvedValue({ [SHA]: "# A" });
    expect(await post({ ...REPO, shas: [SHA] })).toEqual({
      status: 200,
      body: { texts: { [SHA]: "# A" } },
    });
    expect(readBlobs.mock.calls[0]![0]).toMatchObject(REPO);
  });

  it("refuses anything that is not a short list of SHAs", async () => {
    for (const shas of [undefined, [], ["main"], ['a") { x }'], [1], Array(51).fill(SHA)]) {
      expect((await post({ ...REPO, shas })).status).toBe(400);
    }
    expect((await post({ ...REPO, owner: "../x", shas: [SHA] })).status).toBe(400);
    expect(readBlobs).not.toHaveBeenCalled();
  });
});
