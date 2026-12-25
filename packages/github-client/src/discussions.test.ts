import { describe, expect, it, vi } from "vitest";
import { GitHubClient } from "./client";
import { GitHubError } from "./errors";
import {
  codeForGraphQLType,
  discussionBody,
  emojiFromHtml,
  isConversationFor,
  isNoteDiscussion,
  notePathOf,
  pageHash,
  passageBody,
  passageMarker,
  passageOf,
  passageTitle,
  noteMarker,
  pickCategory,
  type DiscussionCategoryDto,
} from "./discussions";

/**
 * A fake GraphQL endpoint. Each request is answered by the first handler whose
 * operation name appears in the query, and every request is recorded.
 */
function fakeGraphQL(handlers: Record<string, (variables: Record<string, unknown>) => Response>) {
  const calls: { operation: string; variables: Record<string, unknown> }[] = [];

  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    expect(String(url)).toBe("https://api.github.com/graphql");
    expect(init?.method).toBe("POST");
    const { query, variables } = JSON.parse(String(init?.body)) as {
      query: string;
      variables: Record<string, unknown>;
    };
    const operation = Object.keys(handlers).find((name) => query.includes(name));
    if (!operation) throw new Error(`No handler for query: ${query.slice(0, 80)}`);
    calls.push({ operation, variables });
    return handlers[operation]!(variables);
  });

  const client = new GitHubClient({
    token: "t",
    fetch: fetchImpl as unknown as typeof globalThis.fetch,
    maxRetries: 1,
  });
  return { client, calls, fetchImpl };
}

function ok(data: unknown, errors?: unknown[]): Response {
  return new Response(JSON.stringify({ data, ...(errors ? { errors } : {}) }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

const repoFields = {
  id: "R_1",
  url: "https://github.com/octo/notes",
  isPrivate: true,
  hasDiscussionsEnabled: true,
  viewerPermission: "ADMIN",
  discussionCategories: {
    nodes: [
      { id: "C_ann", name: "Announcements", slug: "announcements" },
      { id: "C_gen", name: "General", slug: "general" },
    ],
  },
};

function comment(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    body: `body of ${id}`,
    createdAt: "2026-10-01T10:00:00Z",
    url: `https://github.com/octo/notes/discussions/4#${id}`,
    isAnswer: false,
    isMinimized: false,
    viewerDidAuthor: false,
    author: { login: "ada", avatarUrl: "https://avatars/ada", url: "https://github.com/ada" },
    ...extra,
  };
}

function thread(number: number, path: string, comments: unknown[] = []) {
  return {
    id: `D_${number}`,
    number,
    title: "Runbook",
    url: `https://github.com/octo/notes/discussions/${number}`,
    body: `Conversation about it.\n\n${noteMarker(path)}`,
    locked: false,
    category: { name: "General" },
    comments: { totalCount: comments.length, nodes: comments },
  };
}

describe("the note marker", () => {
  it("is an HTML comment naming the note", () => {
    expect(noteMarker("ops/runbook.md")).toBe("<!-- forkleaf:note ops%2Frunbook.md -->");
  });

  it("cannot be closed early or spoofed by a file name", () => {
    const marker = noteMarker("evil --> <script>.md");
    expect(marker.match(/-->/g)).toHaveLength(1);
    expect(marker).not.toContain("<script>");
  });

  it("matches only the exact note, not one whose name starts the same way", () => {
    const body = `hi\n${noteMarker("a.md.bak")}`;
    expect(isNoteDiscussion(body, "a.md.bak")).toBe(true);
    expect(isNoteDiscussion(body, "a.md")).toBe(false);
  });
});

describe("pickCategory", () => {
  const cat = (slug: string): DiscussionCategoryDto => ({ id: `C_${slug}`, name: slug, slug });

  it("prefers General", () => {
    expect(pickCategory([cat("ideas"), cat("general"), cat("q-a")])?.slug).toBe("general");
  });

  it("falls back to Ideas, then to anything usable", () => {
    expect(pickCategory([cat("q-a"), cat("ideas")])?.slug).toBe("ideas");
    expect(pickCategory([cat("show-and-tell")])?.slug).toBe("show-and-tell");
  });

  it("never picks Announcements or Polls", () => {
    expect(pickCategory([cat("announcements"), cat("polls")])).toBeNull();
    expect(pickCategory([])).toBeNull();
  });
});

describe("discussionBody", () => {
  it("links the note on GitHub and carries the marker", () => {
    const body = discussionBody({
      owner: "octo",
      repo: "notes",
      branch: "main",
      path: "my notes/run book.md",
    });
    expect(body).toContain("https://github.com/octo/notes/blob/main/my%20notes/run%20book.md");
    expect(isNoteDiscussion(body, "my notes/run book.md")).toBe(true);
  });

  it("keeps a backtick in a file name from breaking the code span", () => {
    const body = discussionBody({ owner: "o", repo: "r", branch: "main", path: "a`b.md" });
    expect(body).toContain("[`a'b.md`]");
  });
});

describe("GitHubClient.readBlobs", () => {
  it("reads many files at once and leaves out what is not whole text", async () => {
    const { client, calls } = fakeGraphQL({
      Notes: () =>
        ok({
          repository: {
            b0: { text: "# A", isBinary: false, isTruncated: false },
            b1: { text: "cut", isBinary: false, isTruncated: true },
            b2: { text: null, isBinary: true, isTruncated: false },
            b3: null,
          },
        }),
    });
    const repo = { owner: "o", repo: "r", branch: "main", directory: "" };

    expect(await client.readBlobs(repo, ["s1", "s2", "s3", "s4", "s1"])).toEqual({ s1: "# A" });
    expect(calls[0]!.variables).toMatchObject({ owner: "o", name: "r", s0: "s1", s3: "s4" });
    expect(await client.readBlobs(repo, [])).toEqual({});
    expect(calls).toHaveLength(1);
  });
});

describe("GitHubClient.graphql", () => {
  it("turns a GraphQL error into a GitHubError with a code", async () => {
    const { client } = fakeGraphQL({
      Q: () => ok(null, [{ type: "FORBIDDEN", message: "Resource not accessible by integration" }]),
    });

    const error = (await client
      .graphql("query Q { viewer { login } }", {})
      .catch((e: unknown) => e)) as GitHubError;
    expect(error).toBeInstanceOf(GitHubError);
    expect(error.code).toBe("forbidden");
    expect(error.message).toBe("Resource not accessible by integration");
  });

  it("throws on errors beside data unless partial data was asked for", async () => {
    const { client } = fakeGraphQL({
      Q: () => ok({ a: 1 }, [{ type: "NOT_FOUND", message: "gone", path: ["b"] }]),
    });

    await expect(client.graphql("query Q { a }", {})).rejects.toMatchObject({
      code: "not-found",
    });
    await expect(client.graphql("query Q { a }", {}, { allowPartial: true })).resolves.toEqual({
      a: 1,
    });
  });

  it("never retries a write, which might post the same comment twice", async () => {
    const { client, fetchImpl } = fakeGraphQL({
      M: () => new Response("{}", { status: 502 }),
    });

    await expect(client.graphql("mutation M { x }", {}, { write: true })).rejects.toBeInstanceOf(
      GitHubError,
    );
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("does retry a read that hit a server error", async () => {
    let attempts = 0;
    const { client } = fakeGraphQL({
      Q: () => (++attempts === 1 ? new Response("{}", { status: 502 }) : ok({ a: 2 })),
    });

    await expect(client.graphql("query Q { a }", {})).resolves.toEqual({ a: 2 });
    expect(attempts).toBe(2);
  });

  it("maps GraphQL error types", () => {
    expect(codeForGraphQLType("NOT_FOUND")).toBe("not-found");
    expect(codeForGraphQLType("RATE_LIMITED")).toBe("rate-limited");
    expect(codeForGraphQLType("UNPROCESSABLE")).toBe("validation");
    expect(codeForGraphQLType(undefined)).toBe("unknown");
  });
});

describe("findNoteConversation", () => {
  it("reads a known discussion in one request when its marker still matches", async () => {
    const { client, calls } = fakeGraphQL({
      ForkLeafNoteThread: () =>
        ok({
          repository: {
            ...repoFields,
            discussion: thread(4, "ops/runbook.md", [
              { ...comment("c1"), replies: { totalCount: 1, nodes: [comment("r1")] } },
            ]),
          },
        }),
    });

    const found = await client.findNoteConversation({
      owner: "octo",
      repo: "notes",
      path: "ops/runbook.md",
      knownNumber: 4,
    });

    expect(calls.map((c) => c.operation)).toEqual(["ForkLeafNoteThread"]);
    expect(found.repo).toMatchObject({ enabled: true, canComment: true, private: true });
    expect(found.discussion?.number).toBe(4);
    expect(found.discussion?.comments[0]?.replies[0]?.id).toBe("r1");
    expect(found.discussion?.comments[0]?.replyCount).toBe(1);
  });

  it("looks again when the known discussion is about a different note", async () => {
    const { client, calls } = fakeGraphQL({
      ForkLeafNoteThread: (variables) =>
        ok({
          repository: {
            ...repoFields,
            discussion:
              variables.number === 4 ? thread(4, "renamed.md") : thread(9, "ops/runbook.md"),
          },
        }),
      ForkLeafNoteLookup: () =>
        ok({
          repository: {
            ...repoFields,
            discussions: { nodes: [{ number: 9, body: noteMarker("ops/runbook.md") }] },
          },
          search: { nodes: [] },
        }),
    });

    const found = await client.findNoteConversation({
      owner: "octo",
      repo: "notes",
      path: "ops/runbook.md",
      knownNumber: 4,
    });

    expect(calls.map((c) => c.operation)).toEqual([
      "ForkLeafNoteThread",
      "ForkLeafNoteLookup",
      "ForkLeafNoteThread",
    ]);
    expect(found.discussion?.number).toBe(9);
  });

  it("picks the oldest matching discussion, and ignores other repositories in search", async () => {
    const { client, calls } = fakeGraphQL({
      ForkLeafNoteLookup: () =>
        ok({
          repository: {
            ...repoFields,
            discussions: {
              nodes: [
                { number: 12, body: noteMarker("a.md") },
                { number: 3, body: noteMarker("other.md") },
              ],
            },
          },
          search: {
            nodes: [
              { number: 1, body: noteMarker("a.md"), repository: { nameWithOwner: "evil/fork" } },
              { number: 7, body: noteMarker("a.md"), repository: { nameWithOwner: "Octo/Notes" } },
            ],
          },
        }),
      ForkLeafNoteThread: (variables) =>
        ok({ repository: { ...repoFields, discussion: thread(Number(variables.number), "a.md") } }),
    });

    const found = await client.findNoteConversation({ owner: "octo", repo: "notes", path: "a.md" });

    expect(found.discussion?.number).toBe(7);
    expect(calls[1]?.variables.number).toBe(7);
  });

  it("still finds a recent discussion when search fails", async () => {
    const { client } = fakeGraphQL({
      ForkLeafNoteLookup: () =>
        ok(
          {
            repository: {
              ...repoFields,
              discussions: { nodes: [{ number: 2, body: noteMarker("a.md") }] },
            },
            search: null,
          },
          [{ type: "SERVICE_UNAVAILABLE", message: "search is down", path: ["search"] }],
        ),
      ForkLeafNoteThread: () =>
        ok({ repository: { ...repoFields, discussion: thread(2, "a.md") } }),
    });

    const found = await client.findNoteConversation({ owner: "octo", repo: "notes", path: "a.md" });
    expect(found.discussion?.number).toBe(2);
  });

  it("says there is no conversation yet, with what is needed to start one", async () => {
    const { client } = fakeGraphQL({
      ForkLeafNoteLookup: () =>
        ok({ repository: { ...repoFields, discussions: { nodes: [] } }, search: { nodes: [] } }),
    });

    const found = await client.findNoteConversation({ owner: "octo", repo: "notes", path: "a.md" });
    expect(found.discussion).toBeNull();
    expect(found.repo.id).toBe("R_1");
    expect(found.repo.categories.map((c) => c.slug)).toEqual(["announcements", "general"]);
  });

  it("reports Discussions switched off", async () => {
    const { client } = fakeGraphQL({
      ForkLeafNoteLookup: () =>
        ok({
          repository: {
            ...repoFields,
            hasDiscussionsEnabled: false,
            discussions: { nodes: [] },
          },
          search: { nodes: [] },
        }),
    });

    const found = await client.findNoteConversation({ owner: "octo", repo: "notes", path: "a.md" });
    expect(found.repo).toMatchObject({ enabled: false, canComment: false });
  });

  it("lets anyone signed in take part in a public repository", async () => {
    const { client } = fakeGraphQL({
      ForkLeafNoteLookup: () =>
        ok({
          repository: {
            ...repoFields,
            isPrivate: false,
            viewerPermission: null,
            discussions: { nodes: [] },
          },
          search: { nodes: [] },
        }),
    });

    const found = await client.findNoteConversation({ owner: "octo", repo: "notes", path: "a.md" });
    expect(found.repo.canComment).toBe(true);
  });

  it("fails as not-found when the repository is not there", async () => {
    const { client } = fakeGraphQL({
      ForkLeafNoteLookup: () =>
        ok({ repository: null, search: { nodes: [] } }, [
          { type: "NOT_FOUND", message: "Could not resolve", path: ["repository"] },
        ]),
    });

    await expect(
      client.findNoteConversation({ owner: "octo", repo: "gone", path: "a.md" }),
    ).rejects.toMatchObject({ code: "not-found" });
  });
});

describe("writing", () => {
  it("creates a discussion with the title cut to GitHub's limit", async () => {
    const { client, calls } = fakeGraphQL({
      ForkLeafStartConversation: () =>
        ok({ createDiscussion: { discussion: { id: "D_5", number: 5 } } }),
    });

    const created = await client.createNoteDiscussion({
      repositoryId: "R_1",
      categoryId: "C_gen",
      title: "x".repeat(400),
      body: "b",
    });

    expect(created).toEqual({ id: "D_5", number: 5 });
    expect(String(calls[0]?.variables.title)).toHaveLength(256);
  });

  it("posts a comment, and a reply when told what to reply to", async () => {
    const { client, calls } = fakeGraphQL({
      ForkLeafComment: () => ok({ addDiscussionComment: { comment: comment("c9") } }),
    });

    const posted = await client.addDiscussionComment({ discussionId: "D_5", body: "hello" });
    await client.addDiscussionComment({ discussionId: "D_5", body: "hi", replyToId: "c1" });

    expect(posted).toMatchObject({ id: "c9", replies: [], replyCount: 0 });
    expect(calls[0]?.variables).toEqual({ discussionId: "D_5", body: "hello", replyToId: null });
    expect(calls[1]?.variables.replyToId).toBe("c1");
  });

  it("rewrites one of the viewer's own comments in place", async () => {
    const { client, calls } = fakeGraphQL({
      ForkLeafEditComment: () => ok({ updateDiscussionComment: { comment: comment("c9") } }),
    });

    const edited = await client.updateDiscussionComment({ commentId: "c9", body: "new words" });

    expect(edited).toMatchObject({ id: "c9" });
    expect(calls[0]?.variables).toEqual({ commentId: "c9", body: "new words" });
  });
});

// ─── v2: the Lounge ──────────────────────────────────────────────────────────

describe("notePathOf", () => {
  it("reads the note back out of its marker", () => {
    expect(notePathOf(`hi\n\n${noteMarker("ops/run book.md")}`)).toBe("ops/run book.md");
  });

  it("is null for a discussion somebody started on GitHub, or a broken marker", () => {
    expect(notePathOf("Just a question")).toBeNull();
    expect(notePathOf("<!-- forkleaf:note %E0%A4%A -->")).toBeNull();
  });
});

describe("emojiFromHtml", () => {
  it("keeps the character and drops GitHub's markup", () => {
    expect(emojiFromHtml('<div><g-emoji class="g-emoji" alias="pray">🙏</g-emoji></div>')).toBe(
      "🙏",
    );
    expect(emojiFromHtml(null)).toBe("");
  });
});

function summary(number: number, extra: Record<string, unknown> = {}) {
  return {
    id: `D_${number}`,
    number,
    title: `Thread ${number}`,
    url: `https://github.com/octo/notes/discussions/${number}`,
    body: "Opening post",
    createdAt: "2026-10-01T09:00:00Z",
    locked: false,
    isAnswered: false,
    viewerDidAuthor: false,
    author: { login: "ada", avatarUrl: "a", url: "u" },
    category: {
      id: "C_qa",
      name: "Q&A",
      slug: "q-a",
      emojiHTML: "<div><g-emoji>🙏</g-emoji></div>",
      isAnswerable: true,
    },
    comments: { totalCount: 0, nodes: [] },
    ...extra,
  };
}

describe("listDiscussions", () => {
  it("lists threads with their category, note and paging cursor", async () => {
    const { client, calls } = fakeGraphQL({
      ForkLeafLounge: () =>
        ok({
          repository: {
            ...repoFields,
            discussions: {
              pageInfo: { hasNextPage: true, endCursor: "CUR" },
              nodes: [summary(3, { body: `x\n${noteMarker("a.md")}`, isAnswered: true }), null],
            },
          },
        }),
    });

    const lounge = await client.listDiscussions({
      owner: "octo",
      repo: "notes",
      categoryId: "C_qa",
      after: "PREV",
    });

    expect(calls[0]?.variables).toEqual({
      owner: "octo",
      repo: "notes",
      categoryId: "C_qa",
      after: "PREV",
    });
    expect(lounge.nextCursor).toBe("CUR");
    expect(lounge.threads).toHaveLength(1);
    expect(lounge.threads[0]).toMatchObject({
      number: 3,
      notePath: "a.md",
      answered: true,
      category: { slug: "q-a", emoji: "🙏", answerable: true },
      lastActivityAt: "2026-10-01T09:00:00Z",
      commentCount: 0,
    });
  });

  it("asks for every category when none is named, and has no cursor on the last page", async () => {
    const { client, calls } = fakeGraphQL({
      ForkLeafLounge: () =>
        ok({
          repository: {
            ...repoFields,
            discussions: { pageInfo: { hasNextPage: false, endCursor: "END" }, nodes: [] },
          },
        }),
    });

    const lounge = await client.listDiscussions({ owner: "octo", repo: "notes" });
    expect(calls[0]?.variables).toMatchObject({ categoryId: null, after: null });
    expect(lounge.nextCursor).toBeNull();
  });

  it("measures activity by the newest message, a reply included, and whose it was", async () => {
    const { client } = fakeGraphQL({
      ForkLeafLounge: () =>
        ok({
          repository: {
            ...repoFields,
            discussions: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                summary(1, {
                  comments: {
                    totalCount: 2,
                    nodes: [
                      {
                        createdAt: "2026-10-02T09:00:00Z",
                        viewerDidAuthor: false,
                        replies: {
                          nodes: [{ createdAt: "2026-10-03T09:00:00Z", viewerDidAuthor: true }],
                        },
                      },
                    ],
                  },
                }),
                summary(2, {
                  comments: {
                    totalCount: 1,
                    nodes: [
                      {
                        createdAt: "2026-10-02T09:00:00Z",
                        viewerDidAuthor: false,
                        replies: { nodes: [] },
                      },
                    ],
                  },
                }),
              ],
            },
          },
        }),
    });

    const [first, second] = (await client.listDiscussions({ owner: "octo", repo: "notes" }))
      .threads;
    expect(first).toMatchObject({ lastActivityAt: "2026-10-03T09:00:00Z", lastByViewer: true });
    expect(second).toMatchObject({ lastActivityAt: "2026-10-02T09:00:00Z", lastByViewer: false });
  });
});

describe("readDiscussion", () => {
  it("reads any discussion with its opening post and who may mark answers", async () => {
    const { client } = fakeGraphQL({
      ForkLeafNoteThread: () =>
        ok({
          repository: {
            ...repoFields,
            discussion: {
              ...thread(8, "a.md", [
                { ...comment("c1"), viewerCanMarkAsAnswer: true, viewerCanUnmarkAsAnswer: false },
              ]),
              body: "How do I rotate the keys?",
              createdAt: "2026-10-01T08:00:00Z",
              viewerDidAuthor: true,
              author: { login: "me", avatarUrl: "a", url: "u" },
              category: { name: "Q&A", isAnswerable: true },
            },
          },
        }),
    });

    const found = await client.readDiscussion({ owner: "octo", repo: "notes", number: 8 });
    expect(found.discussion).toMatchObject({
      body: "How do I rotate the keys?",
      answerable: true,
      viewerDidAuthor: true,
      author: { login: "me" },
      notePath: null,
    });
    expect(found.discussion?.comments[0]).toMatchObject({
      canMarkAnswer: true,
      canUnmarkAnswer: false,
    });
  });

  it("says when the discussion is gone", async () => {
    const { client } = fakeGraphQL({
      ForkLeafNoteThread: () =>
        ok({ repository: { ...repoFields, discussion: null } }, [
          { type: "NOT_FOUND", message: "Could not resolve", path: ["repository", "discussion"] },
        ]),
    });

    await expect(
      client.readDiscussion({ owner: "octo", repo: "notes", number: 99 }),
    ).rejects.toMatchObject({ code: "not-found" });
  });
});

describe("setDiscussionAnswer", () => {
  it("marks and unmarks, as writes", async () => {
    const { client, calls } = fakeGraphQL({
      ForkLeafMarkAnswer: () => ok({ markDiscussionCommentAsAnswer: { discussion: { id: "D" } } }),
      ForkLeafUnmarkAnswer: () =>
        ok({ unmarkDiscussionCommentAsAnswer: { discussion: { id: "D" } } }),
    });

    await client.setDiscussionAnswer({ commentId: "DC_1", answer: true });
    await client.setDiscussionAnswer({ commentId: "DC_1", answer: false });

    expect(calls.map((c) => [c.operation, c.variables.id])).toEqual([
      ["ForkLeafMarkAnswer", "DC_1"],
      ["ForkLeafUnmarkAnswer", "DC_1"],
    ]);
  });

  it("is not retried after a server error", async () => {
    const { client, fetchImpl } = fakeGraphQL({
      ForkLeafMarkAnswer: () => new Response("{}", { status: 502 }),
    });
    await expect(
      client.setDiscussionAnswer({ commentId: "DC_1", answer: true }),
    ).rejects.toBeInstanceOf(GitHubError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

// ─── v3: passages and published pages ───────────────────────────────────────

describe("passage markers", () => {
  it("round-trips the note and the passage", () => {
    const body = `x\n${passageMarker("ops/run book.md", "Rotate keys\nmonthly.")}`;
    expect(passageOf(body)).toEqual({ path: "ops/run book.md", quote: "Rotate keys\nmonthly." });
    expect(notePathOf(body)).toBe("ops/run book.md");
  });

  it("cannot be closed early by the passage", () => {
    expect(passageMarker("a.md", "evil --> <script>").match(/-->/g)).toHaveLength(1);
  });

  it("is not mistaken for the note's own conversation", () => {
    expect(isNoteDiscussion(passageMarker("a.md", "q"), "a.md")).toBe(false);
  });

  it("opens with the passage quoted, and titles the thread by it", () => {
    const body = passageBody({
      owner: "o",
      repo: "r",
      branch: "main",
      path: "a.md",
      quote: "one\ntwo",
    });
    expect(body).toContain("> one\n> two");
    expect(passageOf(body)).toEqual({ path: "a.md", quote: "one\ntwo" });
    expect(passageTitle("short", "Runbook")).toBe("“short” — Runbook");
    expect(passageTitle("x".repeat(100), "Runbook")).toBe(`“${"x".repeat(57)}…” — Runbook`);
  });
});

describe("the published page's hash", () => {
  it("is the SHA-1 giscus uses — checked against a discussion giscus made on github.com", async () => {
    expect(await pageHash("posts/3rd-post/")).toBe("3ee9a1e53a03c03759a931fc46963d56e74fcabd");
  });

  it("goes into a new conversation's opening post", async () => {
    const hash = await pageHash("a.md");
    const body = discussionBody({ owner: "o", repo: "r", branch: "main", path: "a.md", hash });
    expect(body).toContain(`<!-- sha1: ${hash} -->`);
    expect(isConversationFor(body, "a.md", hash)).toBe(true);
  });

  it("lets a note adopt the discussion giscus opened for its page", async () => {
    const hash = await pageHash("a.md");
    const giscusBody = `# a.md\n\nhttps://me.github.io/notes/a.html\n\n<!-- sha1: ${hash} -->`;
    const { client, calls } = fakeGraphQL({
      ForkLeafNoteLookup: () =>
        ok({
          repository: { ...repoFields, discussions: { nodes: [] } },
          search: { nodes: [] },
          pages: {
            nodes: [{ number: 31, body: giscusBody, repository: { nameWithOwner: "octo/notes" } }],
          },
        }),
      ForkLeafNoteThread: () =>
        ok({
          repository: { ...repoFields, discussion: { ...thread(31, "a.md"), body: giscusBody } },
        }),
    });

    const found = await client.findNoteConversation({ owner: "octo", repo: "notes", path: "a.md" });

    expect(calls[0]?.variables.pageSearch).toBe(`repo:octo/notes in:body "${hash}"`);
    expect(found.discussion?.number).toBe(31);
  });
});

describe("moveConversations", () => {
  const at = { owner: "octo", repo: "notes", branch: "main" };
  const labels = (nodes: unknown[], main = "main") =>
    ok({
      repository: { defaultBranchRef: { name: main }, discussions: { nodes } },
      search: { nodes: [] },
    });

  it("brings a note's conversations along, even when two notes swap names", async () => {
    const sent: Record<string, unknown>[] = [];
    const about = async (id: string, path: string) => ({
      id,
      viewerCanUpdate: true,
      body: discussionBody({ ...at, path, hash: await pageHash(path) }),
    });
    const nodes = [
      await about("D_a", "a b.md"),
      await about("D_b", "b.md"),
      await about("D_c", "other.md"),
      {
        id: "D_p",
        viewerCanUpdate: true,
        body: passageBody({ ...at, path: "b.md", quote: "one line" }),
      },
      { ...(await about("D_x", "b.md")), viewerCanUpdate: false },
    ];
    const { client } = fakeGraphQL({
      ForkLeafLabels: () => labels(nodes),
      ForkLeafRelabel: (variables) => {
        sent.push(variables);
        return ok({ updateDiscussion: { discussion: { id: variables.discussionId } } });
      },
    });

    const moves = [
      { from: "a b.md", to: "b.md" },
      { from: "b.md", to: "a b.md" },
    ];
    expect(await client.moveConversations({ ...at, moves })).toBe(3);
    expect(sent.map((each) => each.discussionId)).toEqual(["D_a", "D_b", "D_p"]);
    expect(sent[0]!.body).toBe((await about("", "b.md")).body);
    expect(sent[1]!.body).toBe((await about("", "a b.md")).body);
    expect(passageOf(String(sent[2]!.body))).toEqual({ path: "a b.md", quote: "one line" });
  });

  it("leaves them alone while the new name is only on a proposal", async () => {
    const { client, calls } = fakeGraphQL({ ForkLeafLabels: () => labels([], "main") });
    const moves = [{ from: "a.md", to: "b.md" }];
    expect(await client.moveConversations({ ...at, branch: "ada/draft", moves })).toBe(0);
    expect(calls).toHaveLength(1);
  });
});

describe("findPassageThreads", () => {
  it("finds the threads about passages of one note, newest first", async () => {
    const { client } = fakeGraphQL({
      ForkLeafPassages: () =>
        ok({
          repository: {
            discussions: {
              nodes: [
                summary(1, { body: passageMarker("a.md", "first") }),
                summary(2, { body: passageMarker("b.md", "other note") }),
                summary(3, { body: noteMarker("a.md") }),
              ],
            },
          },
          search: {
            nodes: [
              {
                ...summary(4, {
                  body: passageMarker("a.md", "older"),
                  comments: {
                    totalCount: 1,
                    nodes: [{ createdAt: "2026-10-05T00:00:00Z", viewerDidAuthor: false }],
                  },
                }),
                repository: { nameWithOwner: "octo/notes" },
              },
              {
                ...summary(1, { body: passageMarker("a.md", "first") }),
                repository: { nameWithOwner: "octo/notes" },
              },
              {
                ...summary(9, { body: passageMarker("a.md", "fork") }),
                repository: { nameWithOwner: "evil/fork" },
              },
            ],
          },
        }),
    });

    const found = await client.findPassageThreads({ owner: "octo", repo: "notes", path: "a.md" });

    expect(found.map((t) => [t.number, t.quote])).toEqual([
      [4, "older"],
      [1, "first"],
    ]);
    expect(found[1]?.notePath).toBe("a.md");
  });
});
