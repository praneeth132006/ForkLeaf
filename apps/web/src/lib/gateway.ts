"use client";

import type { RemoteGateway, RemoteCommitInput, RemoteCommitResult } from "@forkleaf/store";
import type { RepoRef, TreeNode, Workspace } from "@forkleaf/types";
import type {
  DiscussionCommentDto,
  LoungeDto,
  NoteConversationDto,
  ThreadSummaryDto,
} from "@forkleaf/github-client";
import { unpackTree, type PackedTree } from "@/lib/tree-wire";

/**
 * A note's conversation, and — when asked for — the threads about its
 * passages. `passages` is null when that lookup failed on its own.
 */
export type NoteConversationWithPassages = NoteConversationDto & {
  passages?: ThreadSummaryDto[] | null;
};

/**
 * The browser's view of GitHub.
 *
 * Everything goes through our own API routes, which hold the OAuth token. That
 * is the whole point: no token in localStorage, no token in a JS variable, no
 * token in a network request the page can read.
 */

export class ApiGatewayError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiGatewayError";
  }

  /** True when the user needs to sign in again. */
  get needsAuth(): boolean {
    return this.code === "unauthorized";
  }
}

/**
 * Told when the server stops recognising this browser's sign-in.
 *
 * Every call in this file goes through `call`, so this is the one place that
 * sees a 401 whatever asked for it — a tree read, a commit, an image. The
 * alternative was what used to happen: each dialog checked `needsAuth` for its
 * own errand and the parts of the app that never open a dialog — the editor
 * with a note full of pictures in it — carried on as though nothing had
 * changed, because nothing had told them.
 *
 * The server has already dropped the cookie by the time this fires. This is
 * only the news reaching the page that is still showing an avatar.
 */
const expiryListeners = new Set<() => void>();

/**
 * Whether there is a GitHub sign-in here that could expire in the first place.
 *
 * Not every 401 is a session ending. Somebody who never signed in gets one
 * from any route that needs a token, and announcing "your GitHub sign-in has
 * expired" to a person who has never had one would be a scarier and less true
 * statement than the silence it replaced. Only a session that was live and
 * stopped being live is worth interrupting anybody over — so this is set from
 * what the server said about the session, and cleared the moment the news goes
 * out, which also keeps a page full of failing image requests from announcing
 * the same thing forty times.
 */
let signedInToGitHub = false;

/** Subscribes to the sign-in ending. Returns an unsubscribe function. */
export function onSessionExpired(listener: () => void): () => void {
  expiryListeners.add(listener);
  return () => expiryListeners.delete(listener);
}

function announceExpiry(): void {
  for (const listener of expiryListeners) {
    // One listener throwing must not stop the rest being told: this is the
    // notification that the app is signed out, and a page that misses it goes
    // back to failing silently, which is the bug this exists to close.
    try {
      listener();
    } catch (error) {
      console.error("[forkleaf] Session-expiry listener failed:", error);
    }
  }
}

/**
 * Whether the server still recognises this browser's sign-in, asked once for
 * any number of callers.
 *
 * A 401 is not proof the sign-in is over. Responses arrive out of order: the
 * request that renewed the eight-hour token and set a fresh cookie can land
 * before another request, sent a moment earlier with the old cookie, comes
 * back refused. That refusal is about a cookie the browser no longer holds.
 * Signing out on it was how the installed app on a phone kept signing people
 * out after every wake. The server is the authority, and the browser now sends
 * it the newest cookie, so ask.
 *
 * A network failure here counts as "still signed in": being unable to reach
 * the server says nothing about the session, and the request will fail on its
 * own terms.
 */
let confirming: Promise<boolean> | null = null;

function confirmStillSignedIn(): Promise<boolean> {
  confirming ??= fetch("/api/session", {
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(SESSION_TIMEOUT_MS),
  })
    .then(async (response) => {
      if (!response.ok) return false;
      const body = (await response.json().catch(() => null)) as { mode?: string } | null;
      return body?.mode === "github";
    })
    .catch(() => true)
    .finally(() => {
      confirming = null;
    });
  return confirming;
}

async function call<T>(
  url: string,
  init?: RequestInit & { timeoutMs?: number; retried?: boolean },
): Promise<T> {
  let response: Response;
  const { timeoutMs, retried, ...rest } = init ?? {};

  try {
    response = await fetch(url, {
      ...rest,
      headers: { "Content-Type": "application/json", ...init?.headers },
      // A `fetch` with no signal waits forever on a server that accepts the
      // connection and then says nothing, which is not a hypothetical: a
      // suspended laptop and a proxy that holds the socket both do it. Only
      // the calls whose duration is bounded in principle opt in — a commit of
      // fifty notes is allowed to take its time.
      ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
    });
  } catch {
    // Genuine network failure — the sync engine treats this as "still offline"
    // and keeps the change queued.
    throw new ApiGatewayError("network", "No connection to the server.", 0);
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: { code?: string; message?: string };
    } | null;

    const error = new ApiGatewayError(
      body?.error?.code ?? "unknown",
      body?.error?.message ?? `Request failed (${response.status})`,
      response.status,
    );

    if (error.needsAuth && signedInToGitHub) {
      // The session check itself is the authority; asking it about itself
      // would only ask the same question twice.
      const stillSignedIn = url !== "/api/session" && (await confirmStillSignedIn());

      if (stillSignedIn) {
        // The refusal was about an older cookie. Once more, with the current
        // one — and only once, so a route that refuses for its own reasons
        // cannot loop.
        if (!retried) return call<T>(url, { ...init, retried: true });
      } else if (signedInToGitHub) {
        signedInToGitHub = false;
        announceExpiry();
      }
    }

    throw error;
  }

  return (await response.json()) as T;
}

function repoParams(repo: RepoRef): string {
  const params = new URLSearchParams({
    owner: repo.owner,
    repo: repo.repo,
    branch: repo.branch,
  });
  if (repo.directory) params.set("dir", repo.directory);
  return params.toString();
}

/**
 * Resolves a workspace id back to its repo reference.
 *
 * The sync engine only knows workspace ids, so the gateway keeps the lookup
 * table. Workspaces are registered as they are opened.
 */
export class GitHubGateway implements RemoteGateway {
  private readonly workspaces = new Map<string, RepoRef>();

  /** Told when GitHub answers for a repository under a new name. */
  onRenamed: ((from: RepoRef, to: { owner: string; repo: string }) => void) | null = null;

  register(workspace: Workspace): void {
    this.workspaces.set(workspace.id, workspace.repo);
  }

  unregister(workspaceId: string): void {
    this.workspaces.delete(workspaceId);
  }

  private resolve(workspaceId: string): RepoRef {
    const repo = this.workspaces.get(workspaceId);
    if (!repo) throw new ApiGatewayError("not-found", "That workspace is not connected.", 404);
    return repo;
  }

  async listTree(workspaceId: string): Promise<TreeNode[]> {
    const answer = await this.listTreeSince(workspaceId, null);
    return "tree" in answer ? answer.tree : [];
  }

  async listTreeSince(
    workspaceId: string,
    known: string | null,
  ): Promise<{ version: string; tree: TreeNode[] } | { version: string; unchanged: true }> {
    const asked = this.resolve(workspaceId);
    const answer = await call<
      ({ version: string; packed: PackedTree } | { version: string; unchanged: true }) & {
        renamed?: { owner: string; repo: string };
      }
    >(`/api/gh/tree?${repoParams(asked)}&packed=1${known ? `&known=${known}` : ""}`);

    // Once per rename: a second answer to the old name finds it already gone.
    if (answer.renamed && this.workspaces.get(workspaceId) === asked) {
      for (const [id, repo] of this.workspaces) {
        if (repo.owner === asked.owner && repo.repo === asked.repo) {
          this.workspaces.set(id, { ...repo, ...answer.renamed });
        }
      }
      this.onRenamed?.(asked, answer.renamed);
    }

    return "unchanged" in answer
      ? { version: answer.version, unchanged: true }
      : { version: answer.version, tree: unpackTree(answer.packed) };
  }

  async listAllPaths(workspaceId: string): Promise<string[]> {
    const { packed } = await call<{ packed: PackedTree }>(
      `/api/gh/tree?${repoParams(this.resolve(workspaceId))}&all=1&packed=1`,
    );
    return packed.names.map((name, index) => {
      const dir = packed.in[index]!;
      return dir === -1 ? name : `${packed.dirs[dir]}/${name}`;
    });
  }

  async readFile(
    workspaceId: string,
    path: string,
  ): Promise<{ content: string; sha: string } | null> {
    const params = `${repoParams(this.resolve(workspaceId))}&path=${encodeURIComponent(path)}`;
    const { file } = await call<{ file: { content: string; sha: string } | null }>(
      `/api/gh/file?${params}`,
    );
    return file;
  }

  async readBlobs(workspaceId: string, shas: readonly string[]): Promise<Record<string, string>> {
    const { owner, repo, branch, directory } = this.resolve(workspaceId);
    const { texts } = await call<{ texts: Record<string, string> }>("/api/gh/notes", {
      method: "POST",
      body: JSON.stringify({ owner, repo, branch, dir: directory, shas }),
    });
    return texts;
  }

  async commit(input: RemoteCommitInput): Promise<RemoteCommitResult> {
    const repo = this.resolve(input.workspaceId);

    return call<RemoteCommitResult>("/api/gh/commit", {
      method: "POST",
      body: JSON.stringify({
        owner: repo.owner,
        repo: repo.repo,
        branch: repo.branch,
        dir: repo.directory,
        message: input.message,
        squashWindowMs: input.squashWindowMs,
        changes: input.changes,
      }),
    });
  }
}

/**
 * Gateway for local-only mode.
 *
 * Every operation is a no-op that succeeds, so the whole app — editor, sync
 * status, conflict handling — runs unchanged with notes living purely in
 * IndexedDB. This is what makes the app usable without a GitHub account, and
 * what makes it possible to run the project locally with no OAuth setup.
 */
export class LocalGateway implements RemoteGateway {
  async listTree(): Promise<TreeNode[]> {
    return [];
  }

  async listAllPaths(): Promise<string[]> {
    // Nothing is ever remote, so there is nothing on GitHub to tidy up.
    return [];
  }

  async readFile(): Promise<null> {
    // Nothing is ever "remote", so there is never a conflict to detect.
    return null;
  }

  async commit(input: RemoteCommitInput): Promise<RemoteCommitResult> {
    // Report success with a synthetic SHA so the store marks notes as clean.
    const blobShas: Record<string, string> = {};
    for (const change of input.changes) {
      const path = change.op === "rename" ? (change.toPath ?? change.path) : change.path;
      if (change.op !== "delete") blobShas[path] = `local-${Date.now()}`;
    }
    return { sha: `local-${Date.now()}`, blobShas, squashed: false };
  }
}

// ─── Session and setup calls ────────────────────────────────────────────────

export interface SessionResponse {
  mode: "github" | "local";
  user: { id: number; login: string; name: string | null; avatarUrl: string } | null;
  githubAvailable: boolean;
  /** The OAuth scopes GitHub granted this session. Never includes the token. */
  scopes?: string[];
}

/**
 * Who the user is, according to the server.
 *
 * Bounded, because both the editor and the dashboard await this before they
 * render anything at all: an unanswered request here is a loading screen with
 * no way out. The callers already treat a failure as "local mode", which is
 * the right answer when the server cannot be reached anyway.
 */
export async function fetchSession(): Promise<SessionResponse> {
  const session = await call<SessionResponse>("/api/session", { timeoutMs: SESSION_TIMEOUT_MS });
  // The server is the only authority on this, and it is asked on every boot
  // and after every sign-in, so this stays true to what the cookie actually
  // holds rather than to what the page last rendered.
  const stillSignedIn = session.mode === "github";

  /**
   * A session can also end quietly, without a 401 for anyone to catch.
   *
   * The cookie reaches its thirty days; another tab signs out; a call on some
   * other route finds the token dead and drops the cookie there. In all of
   * those the next answer here is a perfectly successful 200 that says "local
   * mode" — no error, nothing thrown, nothing told. The page carries on
   * showing an avatar until something happens to fail.
   *
   * So the disappearance is the news, not only the refusal. Asking the server
   * is then a way for any part of the app to find out where it stands, which
   * is what the failed-push control does before offering to try again.
   */
  const ended = signedInToGitHub && !stillSignedIn;
  signedInToGitHub = stillSignedIn;
  if (ended) announceExpiry();

  return session;
}

/** Generous — this is a guard against never, not a latency budget. */
const SESSION_TIMEOUT_MS = 10_000;

export function signOut(): Promise<{ ok: boolean }> {
  // Leaving on purpose is not a session expiring, and the difference matters:
  // without this, the next `fetchSession` would find the cookie gone and tell
  // somebody who has just pressed "Sign out" that their sign-in has expired.
  signedInToGitHub = false;
  return call<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
}

export interface RepoSummaryDto {
  owner: string;
  name: string;
  fullName: string;
  private: boolean;
  defaultBranch: string;
  description: string | null;
  updatedAt: string;
}

/** One entry in a note's history. Mirrors `NoteCommit` from the GitHub client. */
export interface NoteCommitDto {
  sha: string;
  message: string;
  authorName: string;
  authorLogin: string | null;
  avatarUrl: string | null;
  date: string;
  byForkLeaf: boolean;
}

/**
 * A note's commit history, newest first.
 *
 * Read through our own proxy like everything else, so the access token stays
 * server-side and the reader never has to leave the app to see it.
 */
/**
 * Commits a set of changes straight to a named branch.
 *
 * The sync engine's own commit path goes through a workspace id, which carries
 * a branch — so it can only ever write to the branch the workspace is on. The
 * propose-changes flow needs the other thing: write *these* changes to *that*
 * branch, without moving the workspace onto it first.
 */
export async function commitToBranch(options: {
  owner: string;
  repo: string;
  branch: string;
  directory: string;
  message: string;
  changes: {
    op: "upsert" | "delete" | "rename" | "move";
    path: string;
    toPath?: string;
    content?: string;
    /**
     * How `content` is encoded. Text by default; `base64` for a file that is
     * bytes rather than characters, such as a PDF being kept in the notebook.
     */
    encoding?: "utf8" | "base64";
  }[];
}): Promise<{ sha: string }> {
  const { owner, repo, branch, directory, message, changes } = options;

  return call("/api/gh/commit", {
    method: "POST",
    body: JSON.stringify({ owner, repo, branch, dir: directory, message, changes }),
  });
}

/**
 * Publishes a rendered note as a page in the repository's `docs/` folder, and
 * makes sure GitHub Pages is serving it.
 *
 * The page is committed to the user's own repository and served by GitHub, so
 * nothing about a published note depends on ForkLeaf continuing to exist. See
 * `api/gh/publish` for why that shape was chosen.
 */
export async function publishNote(options: {
  repo: RepoRef;
  slug: string;
  html: string;
  title: string;
}): Promise<{ url: string; siteUrl: string; status: string | null; path: string }> {
  const { repo, ...rest } = options;

  return call("/api/gh/publish", {
    method: "POST",
    body: JSON.stringify({
      owner: repo.owner,
      repo: repo.repo,
      branch: repo.branch,
      dir: repo.directory,
      ...rest,
    }),
  });
}

/** One page published from a repository's `docs/` folder. */
export interface PublishedPage {
  slug: string;
  path: string;
  size: number;
  sha: string;
  /** The public address, or null while Pages is switched off. */
  url: string | null;
}

export interface PublishedPages {
  pages: PublishedPage[];
  site: { url: string; status: string | null; isPublic: boolean } | null;
}

/**
 * Everything this repository currently has published.
 *
 * Asked for rather than remembered: what is published is exactly what is in
 * `docs/`, and the repository is the only copy of that fact worth trusting.
 * Somebody who deletes a page from GitHub directly has unpublished it, and
 * a record kept here would go on claiming otherwise.
 */
export async function listPublishedPages(repo: RepoRef): Promise<PublishedPages> {
  return call(`/api/gh/publish?${repoParams(repo)}`);
}

/** Deletes a published page. The note itself is left alone. */
export async function unpublishNote(repo: RepoRef, slug: string): Promise<{ path: string }> {
  return call("/api/gh/publish", {
    method: "DELETE",
    body: JSON.stringify({
      owner: repo.owner,
      repo: repo.repo,
      branch: repo.branch,
      dir: repo.directory,
      slug,
    }),
  });
}

export async function listNoteHistory(
  repo: RepoRef,
  path: string,
  limit?: number,
): Promise<NoteCommitDto[]> {
  const { commits } = await call<{ commits: NoteCommitDto[] }>(
    `/api/gh/history?${repoParams(repo)}&path=${encodeURIComponent(path)}` +
      (limit ? `&limit=${limit}` : ""),
  );
  return commits;
}

/** One file a commit touched, beside the note being looked at. */
export interface CommitFileDto {
  path: string;
  status: string;
  previousPath: string | null;
}

/**
 * What else one commit changed.
 *
 * Fetched separately from the commit list, and only for the commit somebody is
 * actually looking at: asking this of every commit in a history would be one
 * request per revision for a detail almost none of them will be asked about.
 */
export async function readCommitFiles(
  repo: RepoRef,
  path: string,
  sha: string,
): Promise<{ files: CommitFileDto[]; truncated: boolean }> {
  return await call<{ files: CommitFileDto[]; truncated: boolean }>(
    `/api/gh/history?${repoParams(repo)}&path=${encodeURIComponent(path)}` +
      `&sha=${encodeURIComponent(sha)}&files=1`,
  );
}

/** The content of a note as of one commit, for previewing an old revision. */
export async function readNoteAtCommit(
  repo: RepoRef,
  path: string,
  sha: string,
): Promise<string | null> {
  const { content } = await call<{ content: string | null }>(
    `/api/gh/history?${repoParams(repo)}&path=${encodeURIComponent(path)}&sha=${encodeURIComponent(sha)}`,
  );
  return content;
}

/**
 * The notebook as it stood on a given day.
 *
 * The commit that was current at the end of that day, and the file tree at it.
 * `commit: null` means the repository did not exist yet, which is a true
 * answer rather than a failure.
 */
export async function readNotebookAt(
  repo: RepoRef,
  date: string,
): Promise<{ commit: NoteCommitDto | null; tree: TreeNode[] }> {
  return await call<{ commit: NoteCommitDto | null; tree: TreeNode[] }>(
    `/api/gh/at?${repoParams(repo)}&until=${encodeURIComponent(date)}`,
  );
}

/**
 * One repository, whoever it belongs to.
 *
 * For borrowing: reading somebody else's notebook needs to know which branch
 * they keep it on, which is a fact about their repository and not about yours.
 */
export async function describeRepo(owner: string, repo: string): Promise<RepoSummaryDto> {
  const { repo: found } = await call<{ repo: RepoSummaryDto }>(
    `/api/gh/repos?owner=${encodeURIComponent(owner)}&repo=${encodeURIComponent(repo)}`,
  );
  return found;
}

export async function listRepos(): Promise<RepoSummaryDto[]> {
  const { repos } = await call<{ repos: RepoSummaryDto[] }>("/api/gh/repos");
  return repos;
}

export function bootstrapWorkspace(options?: {
  name?: string;
  directory?: string;
  private?: boolean;
  /** Seed an inbox/notes/projects/archive layout rather than a lone welcome note. */
  scaffold?: boolean;
}): Promise<{ repo: RepoSummaryDto; workspace: RepoRef; seeded: boolean }> {
  return call("/api/gh/bootstrap", {
    method: "POST",
    body: JSON.stringify(options ?? {}),
  });
}

// ─── Branches and pull requests ─────────────────────────────────────────────

export interface BranchSummaryDto {
  name: string;
  sha: string;
  isDefault: boolean;
  protected: boolean;
}

export interface PullRequestDto {
  number: number;
  url: string;
  state: string;
  title: string;
  draft: boolean;
  head: string;
  base: string;
}

export interface SuggestionDto extends PullRequestDto {
  author: string | null;
  /** ISO 8601 — when it was last touched, which is how they are ordered. */
  updatedAt: string;
}

/**
 * The suggestions open on this notebook.
 *
 * Open pull requests, which for a notebook is what a suggestion is: somebody
 * read a page and sent a correction back.
 */
export async function listSuggestions(owner: string, repo: string): Promise<SuggestionDto[]> {
  const { pulls } = await call<{ pulls: SuggestionDto[] }>(
    `/api/gh/suggestions?owner=${encodeURIComponent(owner)}&repo=${encodeURIComponent(repo)}`,
  );
  return pulls;
}

/** A suggestion's change: every note it touches, with both versions of the text. */
export interface SuggestionDetailDto {
  pull: {
    number: number;
    title: string;
    url: string;
    author: string | null;
    base: string;
    head: string;
    baseSha: string;
    headSha: string;
  };
  /** True when the suggestion touches more files than were read. */
  truncated: boolean;
  files: ComparedFileDto[];
}

/**
 * What one suggestion proposes.
 *
 * Read here rather than on GitHub. Both sides come out of this repository by
 * commit — a suggestion arrives from a fork, whose branch does not exist here,
 * but whose head commit does.
 */
export async function readSuggestion(
  owner: string,
  repo: string,
  number: number,
): Promise<SuggestionDetailDto> {
  return await call<SuggestionDetailDto>(
    `/api/gh/suggestions?owner=${encodeURIComponent(owner)}&repo=${encodeURIComponent(repo)}` +
      `&number=${number}`,
  );
}

/** Accepts a suggestion, squashed, the way every other merge here is done. */
export async function acceptSuggestion(options: {
  owner: string;
  repo: string;
  number: number;
  title?: string;
}): Promise<{ merged: boolean; sha: string | null }> {
  return call("/api/gh/review", {
    method: "POST",
    body: JSON.stringify({ ...options, action: "merge", method: "squash" }),
  });
}

export async function listBranches(owner: string, repo: string): Promise<BranchSummaryDto[]> {
  const { branches } = await call<{ branches: BranchSummaryDto[] }>(
    `/api/gh/branches?owner=${encodeURIComponent(owner)}&repo=${encodeURIComponent(repo)}`,
  );
  return branches;
}

export async function createBranch(options: {
  owner: string;
  repo: string;
  name: string;
  from: string;
}): Promise<BranchSummaryDto> {
  const { branch } = await call<{ branch: BranchSummaryDto }>("/api/gh/branches", {
    method: "POST",
    body: JSON.stringify(options),
  });
  return branch;
}

/** One file a comparison touches, with both versions of its text. */
export interface ComparedFileDto {
  path: string;
  /** GitHub's own word: added, modified, removed, renamed. */
  status: string;
  previousPath: string | null;
  /** The text at the merge base, or null when the file is new. */
  before: string | null;
  /** The text on the branch being compared, or null when the file was removed. */
  after: string | null;
  /** False for a picture, or for a file too large to put a diff through. */
  diffable: boolean;
}

export interface BranchComparisonDto {
  base: string;
  head: string;
  mergeBaseSha: string;
  headSha: string;
  aheadBy: number;
  behindBy: number;
  truncated: boolean;
  files: ComparedFileDto[];
}

/**
 * What one branch changed relative to another, text included.
 *
 * Compared against the merge base, not the other branch's tip — so work that
 * landed on `main` while a rewrite was being written is not reported as
 * something the rewrite deletes.
 */
export async function compareBranches(
  owner: string,
  repo: string,
  base: string,
  head: string,
): Promise<BranchComparisonDto> {
  return await call<BranchComparisonDto>(
    `/api/gh/compare?owner=${encodeURIComponent(owner)}&repo=${encodeURIComponent(repo)}` +
      `&base=${encodeURIComponent(base)}&head=${encodeURIComponent(head)}`,
  );
}

/** Throws away an experiment branch, and whatever was tried on it. */
export async function deleteBranch(options: {
  owner: string;
  repo: string;
  name: string;
}): Promise<void> {
  await call("/api/gh/branches", { method: "DELETE", body: JSON.stringify(options) });
}

/** Forks a repository so the user can write to a project they cannot push to. */
export async function forkRepo(
  owner: string,
  repo: string,
): Promise<{ repo: RepoSummaryDto; created: boolean }> {
  return call("/api/gh/fork", {
    method: "POST",
    body: JSON.stringify({ owner, repo }),
  });
}

export async function openPullRequest(options: {
  owner: string;
  repo: string;
  base: string;
  head: string;
  title: string;
  description?: string;
  draft?: boolean;
}): Promise<{ pull: PullRequestDto; crossFork: boolean }> {
  return call("/api/gh/pull", {
    method: "POST",
    body: JSON.stringify(options),
  });
}

/** What a captured page returns: its title, when it was read, and a snapshot. */
export interface CaptureResult {
  url: string;
  title: string;
  capturedAt: string;
  archiveUrl: string | null;
  archivedAt: string | null;
  /** True when the page itself could not be read and the title is the address. */
  titleFromUrl: boolean;
}

/**
 * Reads a web page so a note can cite it, and finds a copy that outlives it.
 *
 * The address is resolved and checked server-side before anything is fetched —
 * see `lib/safe-fetch` for why that cannot be done in the browser.
 */
export async function capturePage(
  url: string,
  /**
   * Which half of the work to wait for.
   *
   * `page` is the fast one — a title, in about a second. `archive` is the slow
   * one, because a page the Wayback Machine has never seen has to be archived
   * before it can be linked, and Save Page Now takes as long as it takes. The
   * capture dialog asks for both at once and shows each as it lands, rather
   * than making the reader watch a spinner for the length of the slower one.
   */
  want: "page" | "archive" | "both" = "both",
): Promise<CaptureResult> {
  return call("/api/capture", {
    method: "POST",
    body: JSON.stringify({ url, want }),
    // Longer than the server's own ceiling for the archive step, so a slow
    // snapshot is reported by the server rather than cut off here.
    timeoutMs: want === "page" ? 15_000 : 70_000,
  });
}

/**
 * One file out of a repository, at the revision a `[[repo:…]]` link named.
 *
 * Separate from the gateway class, which answers for workspaces: a repository
 * link can name a file in a repository nobody has connected as a workspace,
 * and in a directory the workspace does not file its notes in. `ref` is passed
 * as the branch parameter because to the contents API a commit and a branch
 * are the same kind of thing — which is what makes a pinned link show the file
 * as it was when it was described, rather than as it is now.
 */
export async function readRepoFile(options: {
  owner: string;
  repo: string;
  ref: string;
  path: string;
}): Promise<{ content: string; sha: string; size?: number } | null> {
  const params = new URLSearchParams({
    owner: options.owner,
    repo: options.repo,
    branch: options.ref,
    path: options.path,
  });

  const { file } = await call<{ file: { content: string; sha: string; size?: number } | null }>(
    `/api/gh/file?${params.toString()}`,
  );
  return file;
}

/** One note a followed notebook added or changed. */
export interface FollowedChangeDto {
  path: string;
  status: string;
  previousPath: string | null;
}

/**
 * What a followed notebook has written since a moment: the notes, the commit
 * they are compared from (null when the notebook is newer than that), and the
 * commit they are compared to.
 */
export async function listChangesSince(
  repo: RepoRef,
  since: string,
): Promise<{
  baseSha: string | null;
  headSha: string;
  files: FollowedChangeDto[];
  truncated: boolean;
}> {
  return call(`/api/gh/following?${repoParams(repo)}&since=${encodeURIComponent(since)}`);
}

export interface StudyRoomDto {
  enabled: boolean;
  url: string;
  room: { number: number; url: string } | null;
  comments: Array<{
    id: string;
    body: string;
    createdAt: string;
    viewerDidAuthor: boolean;
    author: { login: string; avatarUrl: string } | null;
  }>;
}

/** A shared deck's study room, if it has one. */
export async function readStudyRoom(owner: string, repo: string): Promise<StudyRoomDto> {
  return call(
    `/api/gh/study-room?owner=${encodeURIComponent(owner)}&repo=${encodeURIComponent(repo)}`,
  );
}

/** Brings the signed-in member's progress line up to date, opening the room if need be. */
export async function shareStudyProgress(options: {
  owner: string;
  repo: string;
  deck: string;
  progress: { week: number; streak: number; mastered: number; cards: number; on: string };
}): Promise<{ room: { number: number; url: string } }> {
  return call("/api/gh/study-room", { method: "POST", body: JSON.stringify(options) });
}

export interface LinkPreviewResult {
  url: string;
  title: string | null;
  description: string | null;
  host: string;
  /** A same-origin URL for the page's own picture of itself, or null. */
  image: string | null;
}

/**
 * What is on the other end of a link, for a hover card.
 *
 * Given a short timeout of its own: this fires on hover, and a card that
 * arrives after the pointer has moved on is worse than no card — it would pop
 * up over whatever the reader looked at next.
 */
export async function previewLink(url: string): Promise<LinkPreviewResult> {
  return call(`/api/link-preview?url=${encodeURIComponent(url)}`, { timeoutMs: 8_000 });
}

/** One reference as BibTeX, found by its DOI. */
export async function lookUpReference(doi: string): Promise<{ bibtex: string }> {
  return call(`/api/reference?doi=${encodeURIComponent(doi)}`, { timeoutMs: 15_000 });
}

// ─── Books ──────────────────────────────────────────────────────────────────

/** One chapter, as the book's own record describes it. */
export interface PublishedChapter {
  slug: string;
  title: string;
  /** The note it was rendered from. */
  source: string;
}

/** What a book records about itself, in the repository it was published to. */
export interface PublishedBook {
  version: 1;
  book: string;
  title: string;
  publishedAt: string;
  chapters: PublishedChapter[];
  files: string[];
}

export interface BookState {
  /** Null when this folder has never been published as a book. */
  book: PublishedBook | null;
  /** The public address, or null while Pages is switched off. */
  url: string | null;
  site: { url: string; status: string | null; isPublic: boolean } | null;
}

/**
 * Whether this folder is currently published, and as what.
 *
 * Asked for rather than remembered, and answered from the book's own record
 * rather than from the folder — `docs/handbook/` full of HTML is equally
 * consistent with a book ForkLeaf published and a site somebody wrote by hand,
 * and only the record tells them apart.
 */
export async function readBook(repo: RepoRef, book: string): Promise<BookState> {
  return call(`/api/gh/publish/book?${repoParams(repo)}&book=${encodeURIComponent(book)}`);
}

/**
 * Publishes a folder of notes as a book.
 *
 * The pages arrive already rendered, because rendering them needs a DOM —
 * Mermaid draws into one — and the browser is where that exists. The route's
 * job is to check that every filename is one a book is made of, write them in
 * a single commit, and record what it wrote.
 */
export async function publishBook(options: {
  repo: RepoRef;
  book: string;
  title: string;
  chapters: PublishedChapter[];
  files: { path: string; content: string }[];
}): Promise<{
  url: string;
  siteUrl: string;
  status: string | null;
  dir: string;
  chapters: number;
  /** Files the previous publish wrote that this one no longer needs. */
  removed: number;
}> {
  const { repo, ...rest } = options;

  return call("/api/gh/publish/book", {
    method: "POST",
    body: JSON.stringify({
      owner: repo.owner,
      repo: repo.repo,
      branch: repo.branch,
      dir: repo.directory,
      ...rest,
    }),
  });
}

/** Deletes exactly what the book's record says it wrote. The notes are left alone. */
export async function unpublishBook(
  repo: RepoRef,
  book: string,
): Promise<{ removed: number; paths: string[] }> {
  return call("/api/gh/publish/book", {
    method: "DELETE",
    body: JSON.stringify({
      owner: repo.owner,
      repo: repo.repo,
      branch: repo.branch,
      dir: repo.directory,
      book,
    }),
  });
}

// ─── Decks you can fork ─────────────────────────────────────────────────────

export interface SharedDeck {
  owner: string;
  repo: string;
  sha: string;
  content: string;
}

/** A shared deck's `deck.md`, now or at an earlier commit. Works signed out. */
export async function readSharedDeck(
  owner: string,
  repo: string,
  ref?: string,
): Promise<SharedDeck> {
  const params = new URLSearchParams({ owner, repo });
  if (ref) params.set("ref", ref);
  return call(`/api/gh/deck?${params.toString()}`, { timeoutMs: 20_000 });
}

/** Publishes card lines as a public deck repository of the signed-in user's. */
export async function shareDeck(options: {
  title: string;
  cards: string;
  repo?: string;
}): Promise<{ owner: string; repo: string; sha: string; cards: number }> {
  return call("/api/gh/deck", { method: "POST", body: JSON.stringify(options) });
}

// ─── A note's conversation ──────────────────────────────────────────────────

/** The conversation about a note, from the repository's GitHub Discussions. */
export async function readNoteConversation(options: {
  owner: string;
  repo: string;
  path: string;
  /** The discussion found last time, checked rather than trusted by the server. */
  number?: number;
  /** Also list the threads opened on passages of the note. */
  passages?: boolean;
}): Promise<NoteConversationWithPassages> {
  const params = new URLSearchParams({
    owner: options.owner,
    repo: options.repo,
    path: options.path,
  });
  if (options.number !== undefined) params.set("number", String(options.number));
  if (options.passages) params.set("passages", "1");
  return call(`/api/gh/discussions?${params.toString()}`, { timeoutMs: 20_000 });
}

/** Adds a message to a note's conversation, opening it if this is the first. */
export async function sendNoteMessage(options: {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  title: string;
  body: string;
  number?: number;
  replyTo?: string;
  /** Opens a new thread about this passage, instead of writing in the note's own. */
  passage?: string;
}): Promise<{ number: number; comment: DiscussionCommentDto; passage?: boolean }> {
  // No timeout: a message that gave up waiting may still have been posted,
  // and "it failed" followed by the message appearing is worse than a wait.
  return call("/api/gh/discussions", { method: "POST", body: JSON.stringify(options) });
}

// ─── The Lounge ─────────────────────────────────────────────────────────────

/** A page of the notebook's threads, newest activity first. */
export async function listLounge(options: {
  owner: string;
  repo: string;
  category?: string;
  after?: string;
}): Promise<LoungeDto> {
  const params = new URLSearchParams({ owner: options.owner, repo: options.repo });
  if (options.category) params.set("category", options.category);
  if (options.after) params.set("after", options.after);
  return call(`/api/gh/lounge?${params.toString()}`, { timeoutMs: 20_000 });
}

/** One thread, whatever started it. */
export async function readLoungeThread(options: {
  owner: string;
  repo: string;
  number: number;
}): Promise<NoteConversationDto> {
  const params = new URLSearchParams({
    owner: options.owner,
    repo: options.repo,
    number: String(options.number),
  });
  return call(`/api/gh/lounge?${params.toString()}`, { timeoutMs: 20_000 });
}

/** A message in a thread, or a reply to one of its messages. No timeout — see sendNoteMessage. */
export async function replyInThread(options: {
  owner: string;
  repo: string;
  discussionId: string;
  body: string;
  replyTo?: string;
}): Promise<{ comment: DiscussionCommentDto }> {
  return call("/api/gh/lounge", {
    method: "POST",
    body: JSON.stringify({ ...options, action: "reply" }),
  });
}

/** A new thread in a channel. */
export async function startThread(options: {
  owner: string;
  repo: string;
  repositoryId: string;
  categoryId: string;
  title: string;
  body: string;
}): Promise<{ number: number }> {
  return call("/api/gh/lounge", {
    method: "POST",
    body: JSON.stringify({ ...options, action: "start" }),
  });
}

/** Marks a message as its thread's answer, or takes that back. */
export async function setThreadAnswer(options: {
  owner: string;
  repo: string;
  commentId: string;
  answer: boolean;
}): Promise<void> {
  await call("/api/gh/lounge", {
    method: "POST",
    body: JSON.stringify({ ...options, action: "answer" }),
  });
}
