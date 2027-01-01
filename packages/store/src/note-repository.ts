import {
  compareTreeEntries,
  type Note,
  type NoteFrontmatter,
  type RepoRef,
  type TreeNode,
  type Workspace,
} from "@forkleaf/types";
import {
  parseDocument,
  serializeDocument,
  deriveTitle,
  extname,
  joinPath,
  slugifyFilename,
  uniquePath,
  rewriteRelativeLinks,
  retargetLinks,
  aliasesOf,
  referencedPaths,
} from "@forkleaf/markdown-engine";
import type { LocalDatabase, RemoteGateway, TreeRecord } from "./ports";
import { RecentlyDeleted } from "./recently-deleted";
import { refreshTree } from "./refresh-tree";
import type { SyncEngine } from "./sync-engine";

export interface NoteRepositoryOptions {
  db: LocalDatabase;
  gateway: RemoteGateway;
  sync: SyncEngine;
  now?: () => Date;
  /**
   * Who is editing, for the note's provenance stamp.
   *
   * A function rather than a value because a session can begin, end or change
   * while this repository is alive, and a login captured at construction would
   * keep crediting whoever happened to be signed in when the tab opened.
   * Returns null in local mode, where there is no account to name.
   */
  author?: () => string | null;
  /**
   * Called when a save found words written elsewhere, and where they are kept.
   */
  onKeptCopy?: (path: string, copyPath: string) => void;
}

/**
 * What wrote the file, recorded in the file.
 *
 * These notes are meant to be read on github.com and in other editors, and a
 * reader who finds one has no way of knowing what made it. GitHub renders
 * frontmatter as a table above the document, so this is both a credit and the
 * most direct route from someone else's repository back to the project.
 *
 * Written in full, with its scheme, because that is what makes it a link
 * rather than a piece of text somebody has to retype: GitHub linkifies a URL
 * in that table and does nothing at all with a bare domain.
 */
const GENERATOR = "https://www.forkleaf.in";

/**
 * The API the UI actually talks to.
 *
 * Everything here resolves from local storage first and reaches for the network
 * only when it must, so opening a note is instant on a second visit and works
 * with no connection at all.
 */
/** The best date a note's own frontmatter can offer, if it offers one. */
function frontmatterTimestamp(frontmatter: NoteFrontmatter): string | null {
  for (const value of [frontmatter.updated, frontmatter.created]) {
    if (typeof value !== "string") continue;
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();
  }
  return null;
}

/** Markdown carries front matter; every other text file is kept exactly as written. */
const isMarkdownPath = (path: string) => /\.(md|mdx|markdown)$/i.test(path);

/** A file on GitHub as the note it is here. */
function noteFromFile(
  workspaceId: string,
  path: string,
  file: { content: string; sha: string },
  local?: Note,
): Note {
  // Only markdown has front matter. A `---` line in a canvas or any other
  // file is part of the file.
  const parsed = isMarkdownPath(path)
    ? parseDocument(file.content)
    : { content: file.content, frontmatter: {} as NoteFrontmatter };
  return {
    id: noteId(workspaceId, path),
    workspaceId,
    path,
    content: parsed.content,
    frontmatter: parsed.frontmatter,
    baseSha: file.sha,
    // A read must not look like an edit. Any edit made here is still the
    // most recent one we know of; failing that, the note's own
    // frontmatter may say when it was written; failing that we genuinely
    // do not know, and `null` says so instead of inventing "just now".
    updatedAt: local?.updatedAt ?? frontmatterTimestamp(parsed.frontmatter),
    dirty: false,
    ...(local?.viewMode ? { viewMode: local.viewMode } : {}),
  };
}

/** The most notes, and roughly the most text, one request brings. */
const BATCH_NOTES = 40;
const BATCH_BYTES = 400_000;
/** GitHub cuts longer files short when many are asked for at once. */
const LARGEST_KEPT = 500_000;
/** Notes that changed elsewhere are read one by one, so only so many at a time. */
const MAX_REREAD = 50;

interface RemoteFile {
  path: string;
  sha: string;
  size: number;
}

/** The notes and canvases of a tree that GitHub has. */
function readableFiles(tree: readonly TreeNode[]): RemoteFile[] {
  return tree.flatMap((node) => {
    if (node.children) return readableFiles(node.children);
    const { path, sha, size = 0 } = node;
    if (!sha || size > LARGEST_KEPT) return [];
    return isMarkdownPath(path) || /\.canvas$/i.test(path) ? [{ path, sha, size }] : [];
  });
}

function batches(files: readonly RemoteFile[]): RemoteFile[][] {
  const all: RemoteFile[][] = [];
  let bytes = 0;
  for (const file of files) {
    const last = all.at(-1);
    if (!last || last.length >= BATCH_NOTES || bytes + file.size > BATCH_BYTES) {
      all.push([file]);
      bytes = file.size;
    } else {
      last.push(file);
      bytes += file.size;
    }
  }
  return all;
}

/** How many notes' last written text to remember. More than can be open. */
const MAX_REMEMBERED = 50;

export class NoteRepository {
  private readonly db: LocalDatabase;
  private readonly gateway: RemoteGateway;
  private readonly sync: SyncEngine;
  private readonly now: () => Date;
  private readonly author: () => string | null;
  /** Tree SHAs already compared, so a tree that lags behind is not re-read for. */
  private readonly compared = new Map<string, string>();
  /**
   * The last tree of each workspace, as GitHub described it.
   *
   * The same object while the repository has not changed, so everything
   * derived from it — the sorted sidebar, the list of folders — is derived
   * once rather than on every check for news.
   */
  private readonly trees = new Map<string, TreeRecord>();
  /** The last text this tab wrote for each note, to tell its own writes apart. */
  private readonly written = new Map<string, string>();
  /**
   * The version of a file that GitHub's newer one last took the place of here.
   *
   * What is typed as the newer one arrives was still based on the older.
   */
  private readonly replaced = new Map<string, { from: string | null; to: string }>();
  /** Saves under way, by note, so two of the same note never overlap. */
  private readonly saving = new Map<string, Promise<unknown>>();

  constructor(options: NoteRepositoryOptions) {
    this.db = options.db;
    this.gateway = options.gateway;
    this.sync = options.sync;
    this.now = options.now ?? (() => new Date());
    this.author = options.author ?? (() => null);
    this.bin = new RecentlyDeleted(this.db, this.now);
    this.onKeptCopy = options.onKeptCopy ?? (() => undefined);
  }

  /** What was deleted here lately, and can still be put back. */
  readonly bin: RecentlyDeleted;
  private readonly onKeptCopy: (path: string, copyPath: string) => void;

  /** True while a save of this note has not reached storage yet. */
  isSaving(id: string): boolean {
    return this.saving.has(id);
  }

  /** Runs saves of one note in the order they were asked for. */
  private async inTurn<T>(id: string, work: () => Promise<T>): Promise<T> {
    const turn = (this.saving.get(id) ?? Promise.resolve()).then(work, work);
    this.saving.set(id, turn);
    try {
      return await turn;
    } finally {
      if (this.saving.get(id) === turn) this.saving.delete(id);
    }
  }

  /**
   * Keeps a version of a note this tab never saw, as a note of its own.
   *
   * Two tabs with the same note open normally show each other's typing as it
   * is saved. When they type in the same instant, or the browser cannot pass
   * messages between tabs, the save about to happen would replace words nobody
   * here has read — so those are put beside it first.
   */
  private async keepOtherVersion(stored: Note): Promise<void> {
    const extension = extname(stored.path);
    const stem = stored.path.slice(0, stored.path.length - extension.length);
    const path = uniquePath(
      `${stem} (other tab)${extension}`,
      await this.storedPaths(stored.workspaceId),
    );
    const copy: Note = {
      ...stored,
      id: noteId(stored.workspaceId, path),
      path,
      baseSha: null,
      dirty: true,
    };
    await this.sync.recordUpsert(
      copy,
      isMarkdownPath(path) ? serializeDocument(copy.content, copy.frontmatter) : copy.content,
    );
    this.onKeptCopy(stored.path, path);
  }

  /**
   * Refreshes the provenance a note carries into its repository.
   *
   * `updated` and `editedBy` answer the two questions anyone browsing a notes
   * repository on GitHub actually has — when was this last touched, and by
   * whom — without needing `git log`. They are deliberately the only fields
   * maintained automatically: a word count or a reading time would change on
   * every save and turn every commit diff into noise about nothing.
   *
   * Whatever else the note carries is preserved and ordered first, so a field
   * somebody added by hand is not shuffled to the bottom on the next keystroke.
   */
  private stamp(frontmatter: NoteFrontmatter): NoteFrontmatter {
    const editedBy = this.author();

    return {
      ...frontmatter,
      updated: this.now().toISOString(),
      ...(editedBy ? { editedBy } : {}),
      generator: GENERATOR,
    };
  }

  // ─── Workspaces ───────────────────────────────────────────────────────────

  listWorkspaces(): Promise<Workspace[]> {
    return this.db.listWorkspaces();
  }

  async addWorkspace(workspace: Workspace): Promise<void> {
    await this.db.putWorkspace(workspace);
  }

  async removeWorkspace(id: string): Promise<void> {
    // Only disconnects locally. The GitHub repository is never touched —
    // deleting somebody's repo is not a thing this app should ever do.
    await this.db.deleteWorkspace(id);
    await this.bin.forgetAll(id);
    this.trees.delete(id);
  }

  /**
   * Points a workspace's published pages at another repository, or back at its
   * own.
   *
   * Stored on the workspace rather than derived, because it is a choice and
   * nothing else records it. Passing null clears the field entirely instead of
   * writing a null into it, so a workspace that has never been split and one
   * that has been un-split are the same shape.
   */
  async setPublishTarget(id: string, target: RepoRef | null): Promise<Workspace | null> {
    const workspace = await this.db.getWorkspace(id);
    if (!workspace) return null;

    const next: Workspace = { ...workspace };
    if (target) next.publishRepo = target;
    else delete next.publishRepo;

    await this.db.putWorkspace(next);
    return next;
  }

  async touchWorkspace(id: string): Promise<void> {
    const workspace = await this.db.getWorkspace(id);
    if (workspace) {
      await this.db.putWorkspace({ ...workspace, lastOpenedAt: this.now().toISOString() });
    }
  }

  // ─── Tree ─────────────────────────────────────────────────────────────────

  /**
   * Returns the cached tree immediately, then refreshes from GitHub in the
   * background via `onUpdate`. The sidebar renders on the first call and
   * repaints when the network answers.
   */
  async getTree(workspaceId: string, onUpdate?: (tree: TreeNode[]) => void): Promise<TreeNode[]> {
    const held = this.trees.get(workspaceId) ?? (await this.db.getTreeRecord(workspaceId));

    const refresh = async (): Promise<TreeRecord> => {
      const { record, saved } = await refreshTree(this.db, this.gateway, workspaceId, held);
      this.trees.set(workspaceId, record);
      // On screen first. Storing thirty thousand entries takes a moment, and
      // failing to store them only costs the next visit its head start.
      saved.catch(() => {});
      return record;
    };

    if (!held || held.tree.length === 0) {
      // Nothing cached, so there is nothing to show until the network answers.
      const record = await refresh().catch(() => held);
      return this.withPending(workspaceId, record?.tree ?? []);
    }

    this.trees.set(workspaceId, held);
    void refresh().then(
      ({ tree }) => onUpdate?.(this.withPending(workspaceId, tree)),
      // Offline or rate limited: the cached tree stays on screen.
      () => {},
    );
    return this.withPending(workspaceId, held.tree);
  }

  /**
   * The tree as GitHub has it now, or null if it could not be asked.
   *
   * Unlike `getTree`, which answers from the cache first: for finding out
   * which open notes changed, where yesterday's list is no use.
   */
  async freshTree(workspaceId: string): Promise<TreeNode[] | null> {
    const held = this.trees.get(workspaceId) ?? (await this.db.getTreeRecord(workspaceId));
    try {
      const { record, saved } = await refreshTree(this.db, this.gateway, workspaceId, held);
      this.trees.set(workspaceId, record);
      saved.catch(() => {});
      return this.withPending(workspaceId, record.tree);
    } catch {
      return null;
    }
  }

  /**
   * The repository's tree, corrected by what has not been pushed yet.
   *
   * Both trees this method is handed describe GitHub: the cache is the last
   * answer GitHub gave, and a refresh is the current one. Neither knows about
   * a note deleted thirty seconds ago and still sitting in the queue — so the
   * sidebar used to put deleted notes and deleted folders straight back on
   * screen the moment anything refreshed the tree, which is indistinguishable
   * from delete not working. With a queue that cannot drain — an expired
   * sign-in, no connection — they came back and stayed.
   *
   * Applying the queue on top makes the sidebar agree with what the person
   * did, and it stops agreeing the moment the deletion is really committed and
   * GitHub stops listing the path.
   */
  private withPending(workspaceId: string, tree: TreeNode[]): TreeNode[] {
    const pending = this.sync.pendingFor(workspaceId);
    if (pending.length === 0) return tree;

    let next = tree;
    for (const change of pending) {
      if (change.op === "delete") {
        next = withoutPath(next, change.path);
      } else if (change.op === "rename" || change.op === "move") {
        // `move` was missing here, and a `move` is how everything that is not
        // a note travels — including a PDF, which the tree does list. So
        // renaming a folder holding a paper left the old folder on screen with
        // the paper still in it, beside the new one: the duplicate folder that
        // appears after a rename. Deleting that "duplicate" then deleted the
        // real files, pictures included.
        next = withoutPath(next, change.path);
        if (change.toPath && listed(change.toPath)) next = withPath(next, change.toPath);
      } else if (listed(change.path)) {
        next = withPath(next, change.path);
      }
    }
    return next;
  }

  // ─── Notes ────────────────────────────────────────────────────────────────

  /**
   * The copy of a note kept on this device, or null if it has never been read.
   *
   * No network, so it answers in milliseconds: what to show while `openNote`
   * asks GitHub whether there is anything newer.
   */
  async cachedNote(workspaceId: string, path: string): Promise<Note | null> {
    return (await this.db.getNote(noteId(workspaceId, path))) ?? null;
  }

  /**
   * Brings the notes nobody has opened here onto this device.
   *
   * Search, links, tasks and the study tools read what is stored, so on a new
   * device they knew only the notes that happened to have been opened there.
   * Answers with how many notes were added or brought up to date.
   *
   * Never touches a note with unsent edits, or one `busy` says is on screen:
   * a newer text stored under an open note would be based on, and then
   * replaced by, what is typed into the older one.
   */
  async keepNotebook(
    workspaceId: string,
    tree: readonly TreeNode[],
    options: {
      busy?: (path: string) => boolean;
      signal?: AbortSignal;
      onProgress?: (here: number, total: number) => void;
    } = {},
  ): Promise<number> {
    const { busy = () => false, signal, onProgress } = options;
    const files = readableFiles(tree);
    const stored = new Map((await this.db.listNotes(workspaceId)).map((note) => [note.path, note]));
    const absent = files.filter((file) => !stored.has(file.path));
    let here = files.length - absent.length;
    let changed = 0;
    onProgress?.(here, files.length);

    if (this.gateway.readBlobs) {
      for (const batch of batches(absent)) {
        if (signal?.aborted) return changed;
        const texts = await this.gateway.readBlobs(
          workspaceId,
          batch.map((file) => file.sha),
        );
        for (const { path, sha } of batch) {
          const text = texts[sha];
          if (text === undefined || signal?.aborted) continue;
          const id = noteId(workspaceId, path);
          await this.inTurn(id, async () => {
            // Opened, written or deleted while this was on its way.
            if (busy(path) || (await this.db.getNote(id))) return;
            await this.db.putNote(noteFromFile(workspaceId, path, { content: text, sha }));
            changed += 1;
          });
          here += 1;
        }
        onProgress?.(here, files.length);
      }
    }

    // Changed elsewhere since. The tree may be older than what is stored here,
    // so these ask for the file as it is now and not for the tree's SHA.
    const stale = files.filter(({ path, sha }) => {
      const note = stored.get(path);
      return note && !note.dirty && note.baseSha !== sha && this.compared.get(note.id) !== sha;
    });
    for (const { path, sha } of stale.slice(0, MAX_REREAD)) {
      if (signal?.aborted) return changed;
      if (busy(path)) continue;
      const id = noteId(workspaceId, path);
      const note = await this.openNote(workspaceId, path);
      this.compared.set(id, sha);
      if (note.baseSha !== stored.get(path)!.baseSha) changed += 1;
    }
    return changed;
  }

  /** Opens a note, preferring unpushed local edits over the remote copy. */
  async openNote(
    workspaceId: string,
    path: string,
    options: {
      /** GitHub's SHA for the file, when a fresh tree has just said. */
      sha?: string;
    } = {},
  ): Promise<Note> {
    const id = noteId(workspaceId, path);
    const local = await this.db.getNote(id);

    // Local edits always win; pulling over them would discard the user's work.
    if (local?.dirty) return local;
    // The same file as the one held here, so there is nothing to fetch.
    if (local && options.sha && local.baseSha === options.sha) return local;

    try {
      const remote = await this.gateway.readFile(workspaceId, path);
      if (remote) {
        // The note is usually on screen while this is in flight, so it may have
        // been edited, or edited and pushed, since the question was asked. That
        // copy is newer than this answer and must not be written over.
        return await this.inTurn(id, async () => {
          const current = await this.db.getNote(id);
          if (current && (current.dirty || current.baseSha !== local?.baseSha)) return current;
          // The same file as the one held here. Read back, it has the blank line
          // that follows its front matter, and storing that made a note look
          // rewritten by somebody else each time it was checked.
          if (current && current.baseSha === remote.sha) return current;

          const note = noteFromFile(workspaceId, path, remote, local);
          await this.db.putNote(note);
          if (current) this.replaced.set(id, { from: current.baseSha, to: remote.sha });
          return note;
        });
      }
    } catch {
      // Offline: fall through to whatever we have cached.
    }

    if (local) return local;

    throw new Error(`Note not found: ${path}`);
  }

  /** Saves an edit locally and queues it for GitHub. Returns immediately. */
  saveNote(note: Note, content: string, frontmatter?: NoteFrontmatter): Promise<Note> {
    const id = noteId(note.workspaceId, note.path);
    return this.inTurn(id, () => this.writeNote(note, content, frontmatter));
  }

  private async writeNote(
    note: Note,
    content: string,
    frontmatter?: NoteFrontmatter,
  ): Promise<Note> {
    // A canvas, or any file that is not markdown, is saved exactly as written:
    // provenance stamped at the top of a JSON file is a broken file.
    const markdown = isMarkdownPath(note.path);
    const nextFrontmatter = markdown ? this.stamp(frontmatter ?? note.frontmatter) : {};

    // The note passed from the UI might have a stale baseSha if a background
    // sync finished and updated the database since the UI last read it.
    // Overwriting the database with the UI's stale baseSha causes the next
    // sync to falsely detect a conflict. Read the current baseSha from the
    // store first.
    const id = noteId(note.workspaceId, note.path);
    const current = await this.db.getNote(id);
    let baseSha = current?.baseSha ?? note.baseSha;

    if (
      current &&
      current.content.trim() !== "" &&
      // Not the text this save started from, not the last thing written here,
      // and not already what is being saved: somebody else wrote it.
      current.content !== note.content &&
      current.content !== this.written.get(id) &&
      current.content !== content
    ) {
      const replaced = this.replaced.get(id);
      if (replaced && !current.dirty && current.baseSha === replaced.to) {
        // GitHub's, not a tab's, so it is safe there. Saved as based on the
        // version it really was based on, the sync asks which one to keep.
        baseSha = replaced.from;
      } else {
        await this.keepOtherVersion(current);
      }
    }
    // What storage holds if the write below fails, so the next try does not
    // take this tab's own starting text for somebody else's.
    if (!this.written.has(id)) this.written.set(id, current?.content ?? note.content);

    const updated: Note = {
      ...note,
      baseSha,
      content,
      frontmatter: nextFrontmatter,
      updatedAt: this.now().toISOString(),
      dirty: true,
    };

    // The IndexedDB write happens inside recordUpsert, in the same transaction
    // as the queue write.
    await this.sync.recordUpsert(
      updated,
      markdown ? serializeDocument(content, nextFrontmatter) : content,
    );
    this.written.delete(id);
    this.written.set(id, content);
    if (this.written.size > MAX_REMEMBERED) {
      this.written.delete(this.written.keys().next().value!);
    }
    return updated;
  }

  /**
   * Creates a note, deriving a safe filename from the title and avoiding
   * collisions with anything already in the folder.
   */
  async createNote(options: {
    workspaceId: string;
    folder: string;
    title: string;
    content?: string;
    /**
     * Fields to record beside the ones every note gets.
     *
     * For a note that is *about* something — a paper's author and the date it
     * was published — where the facts are known at the moment of creation and
     * would otherwise have to be typed in again by hand.
     */
    frontmatter?: NoteFrontmatter;
    existingPaths: string[];
  }): Promise<Note> {
    const filename = `${slugifyFilename(options.title)}.md`;
    // The stored notes as well as the caller's list: another tab may have made
    // a note of this name since this one last read the tree.
    const path = uniquePath(joinPath(options.folder, filename), [
      ...options.existingPaths,
      ...(await this.storedPaths(options.workspaceId)),
    ]);
    const timestamp = this.now().toISOString();

    // Title and creation date first, then the maintained fields, so the table
    // GitHub renders reads in the order somebody would ask the questions.
    const frontmatter: NoteFrontmatter = this.stamp({
      title: options.title,
      created: timestamp,
      // Merged over the defaults rather than under them, so a caller that
      // knows the note's real title — a paper's, rather than the filename it
      // was created from — is the one that wins.
      ...options.frontmatter,
    });
    const content = options.content ?? `# ${options.title}\n\n`;

    const note: Note = {
      id: noteId(options.workspaceId, path),
      workspaceId: options.workspaceId,
      path,
      content,
      frontmatter,
      // Never pushed yet, so there is nothing to conflict against.
      baseSha: null,
      updatedAt: timestamp,
      dirty: true,
    };

    await this.sync.recordUpsert(note, serializeDocument(content, frontmatter));
    return note;
  }

  /**
   * Deletes a note by path, whether or not it can be read first.
   *
   * Deleting used to require opening the note, because the delete is recorded
   * against the note's own base SHA. But opening reaches for GitHub, and when
   * GitHub will not answer — an expired token, no connection, a file that was
   * only ever listed in the tree and never opened — the read threw and the
   * delete never happened. Nothing was removed and nothing said why, which is
   * exactly the state where somebody most wants to be able to tidy up.
   *
   * So a note we cannot read is deleted on the strength of its path and the
   * SHA the tree already reported. That is all the commit needs.
   */
  async deletePath(workspaceId: string, path: string, sha?: string): Promise<string | null> {
    const id = noteId(workspaceId, path);
    const stored = await this.db.getNote(id);
    if (stored) {
      return this.deleteNote(stored);
    }

    let note: Note | null = null;
    try {
      note = await this.openNote(workspaceId, path);
    } catch {
      // Unreadable, which is not a reason to refuse to delete it.
    }

    return this.deleteNote(
      note ?? {
        id,
        workspaceId,
        path,
        content: "",
        frontmatter: {},
        baseSha: sha ?? null,
        updatedAt: null,
        dirty: false,
      },
    );
  }

  /** Returns what to restore it by, or null when no copy could be kept. */
  async deleteNote(note: Note): Promise<string | null> {
    const current = await this.db.getNote(note.id);
    const target = current ?? note;

    /**
     * Clean up the pictures this note used — the ones nothing else is using.
     *
     * The "nothing else" is the whole of it, and it was missing. Reported from
     * a real repository: a note was renamed, a copy of it appeared at the old
     * path, the copy was deleted for being a copy — and every screenshot in
     * the note that was *kept* turned into a broken link on GitHub. The copy
     * pointed at the same files, so deleting it deleted them.
     *
     * That is the worst failure this app can have. A note is recoverable from
     * git history; a picture deleted out from under a note that still links to
     * it leaves a document nobody can repair from inside the app, and the
     * person who deleted a duplicate had every reason to think they were
     * removing nothing.
     *
     * So an asset goes only when no other note this device knows about points
     * at it. Local knowledge is a floor rather than a guarantee — a note on
     * another machine could hold the only other reference — which is the
     * second reason to be conservative here: leaving an unused image behind
     * costs a few kilobytes and is found later by the unused-images scan.
     * Removing one in use costs somebody their notes.
     */
    const others = (await this.db.listNotes(target.workspaceId)).filter(
      (candidate) => candidate.id !== target.id && candidate.path !== target.path,
    );
    const stillUsed = new Set<string>();
    for (const candidate of others) {
      for (const path of referencedPaths(candidate.path, candidate.content)) {
        stillUsed.add(path);
      }
    }

    const leaving = [...referencedPaths(target.path, target.content)].filter(
      (assetPath) => !stillUsed.has(assetPath),
    );

    // The copy goes in the bin before anything is taken away.
    const itself = await this.db.getAsset(target.id);
    const files = itself ? [itself] : [];
    for (const assetPath of leaving) {
      const asset = await this.db.getAsset(`${target.workspaceId}::${assetPath}`);
      if (asset) files.push(asset);
    }
    const isText = target.content !== "" || !itself;
    const kept = await this.bin.keep(
      target.workspaceId,
      target.path,
      isText ? target : null,
      files,
    );

    await this.sync.recordDelete(target);
    if (itself) await this.db.deleteAsset(itself.id);

    for (const assetPath of leaving) {
      const id = `${target.workspaceId}::${assetPath}`;
      const stored = await this.db.getAsset(id);

      /**
       * An asset that never reached GitHub must not be deleted from it.
       *
       * Asking git to remove a path that is not in the tree is not a no-op —
       * GitHub rejects the whole commit with `GitRPC::BadObjectState`, and
       * since a flush is one atomic commit, that one impossible deletion took
       * every note queued behind it down with it. The queue then retried the
       * same impossible commit forever, which is what "couldn't sync" that
       * never clears actually was.
       *
       * No local record means the note came from the repository and its images
       * are presumed to be there too, which is the case worth attempting.
       */
      if (!stored || stored.pushed) {
        await this.sync.recordAssetDelete(target.workspaceId, assetPath);
      }

      // Local copy goes with it: the note that used it is gone, and nothing
      // else on this device points at it.
      await this.db.deleteAsset(id);
    }
    return kept;
  }

  /**
   * Puts something back from the bin, at the path it had or beside whatever
   * has taken that path since. Returns where it landed.
   */
  async restoreDeleted(
    workspaceId: string,
    id: string,
    taken: readonly string[],
  ): Promise<string | null> {
    const item = await this.bin.read(id);
    if (!item) return null;

    const held = [...taken, ...(await this.storedPaths(workspaceId))];
    let landed = item.path;

    if (item.raw !== null) {
      landed = uniquePath(item.path, held);
      const parsed = isMarkdownPath(landed)
        ? parseDocument(item.raw)
        : { content: item.raw, frontmatter: {} as NoteFrontmatter };
      await this.saveNote(
        {
          id: noteId(workspaceId, landed),
          workspaceId,
          path: landed,
          content: parsed.content,
          frontmatter: parsed.frontmatter,
          baseSha: null,
          updatedAt: null,
          dirty: true,
        },
        parsed.content,
        parsed.frontmatter,
      );
    }

    for (const asset of item.assets) {
      if (await this.db.getAsset(asset.id)) continue;
      await this.db.putAsset({ ...asset, pushed: false });
      await this.sync.recordAssetUpsert(workspaceId, asset.path, asset.data);
    }

    await this.bin.forget(workspaceId, [id]);
    return landed;
  }

  /**
   * Every file under a folder, notes and images alike.
   *
   * The sidebar's tree is Markdown only, which is right for a sidebar and
   * wrong for acting on a folder as a whole: the pictures a folder's notes use
   * live in an `assets` directory inside it, and that directory is invisible
   * to a tree that lists nothing but `.md`.
   *
   * The consequence was that deleting a folder deleted its notes and left its
   * images behind, in a directory nothing pointed at any more — so a folder
   * "deleted" in the app was still sitting on github.com, holding files, and
   * unreachable from the app that made it. Renaming had the same shape: the
   * notes moved, the images stayed.
   *
   * Falls back to the notes it already knows about when the repository cannot
   * be listed. A folder that cannot be enumerated is still a folder somebody
   * asked to delete, and removing the notes is better than removing nothing.
   */
  private async pathsUnder(
    workspaceId: string,
    folder: string,
    known: string[],
  ): Promise<string[]> {
    const prefix = `${folder}/`;
    // Images on this device, which a notebook with no repository has nowhere
    // else to list.
    const assets = (await this.db.listAssets(workspaceId)).map((asset) => asset.path);
    known = [...known, ...assets];
    try {
      const all = await this.gateway.listAllPaths(workspaceId);
      const under = all.filter((path) => path.startsWith(prefix));

      // Union, not replacement: a note created moments ago is in `known` and
      // not yet in anything GitHub would list back.
      return [...new Set([...under, ...known.filter((path) => path.startsWith(prefix))])];
    } catch {
      return known.filter((path) => path.startsWith(prefix));
    }
  }

  /**
   * Deletes a folder: every note in it, and every file beside them.
   *
   * `known` is what the sidebar believes is in there, which is the Markdown.
   * Anything else under the folder — images, and any other file a repository
   * may hold — is found by listing the repository and removed by path.
   */
  async deleteFolderContents(
    workspaceId: string,
    folder: string,
    known: string[],
  ): Promise<string[]> {
    const markdown = (path: string) => path.toLowerCase().endsWith(".md");
    const kept: string[] = [];

    for (const path of await this.pathsUnder(workspaceId, folder, known)) {
      if (markdown(path)) {
        // By path: a folder is deleted as a whole, and one note inside it that
        // cannot be read is not a reason to abandon the rest halfway through.
        const id = await this.deletePath(workspaceId, path);
        if (id) kept.push(id);
      } else {
        const asset = await this.db.getAsset(`${workspaceId}::${path}`);
        const id = asset ? await this.bin.keep(workspaceId, path, null, [asset]) : null;
        if (id) kept.push(id);
        await this.sync.recordAssetDelete(workspaceId, path);
        await this.db.deleteAsset(`${workspaceId}::${path}`);
      }
    }
    return kept;
  }

  /**
   * Moves every file under a folder to a new prefix.
   *
   * Notes go through `renameNote`, so their relative links are rewritten as
   * part of the move. Everything else is moved as bytes, which is why the
   * images have to move at all: leaving them behind worked — `renameNote`
   * repoints the links at wherever the file still is — but it left a stray
   * `assets` directory at the old path for every folder anybody ever
   * reorganised, and made "move this folder" quietly not move most of it.
   */
  async moveFolderContents(
    workspaceId: string,
    from: string,
    to: string,
    known: string[],
  ): Promise<Map<string, string>> {
    const markdown = (path: string) => path.toLowerCase().endsWith(".md");
    const moved = new Map<string, string>();

    const moving = await this.pathsUnder(workspaceId, from, known);
    await this.refuseCollisions(workspaceId, from, to, moving, known);

    for (const path of moving) {
      const target = `${to}${path.slice(from.length)}`;
      moved.set(path, target);

      if (markdown(path)) {
        let note: Note | null = (await this.db.getNote(noteId(workspaceId, path))) ?? null;
        if (!note) {
          try {
            note = await this.openNote(workspaceId, path);
          } catch {
            // Unreadable: move it as bytes rather than not at all. Its links
            // are relative to a folder that moved wholesale, so they still
            // resolve to the same files.
            note = null;
          }
        }

        // The folder is named as moving, so links inside it are left alone:
        // everything they point at is coming too. Links pointing out of it are
        // still rewritten, since the note is now a level further away from
        // whatever they name.
        if (note) await this.renameNote(note, target, { movedFolder: { from, to } });
        else await this.sync.recordAssetMove(workspaceId, path, target);
      } else {
        await this.sync.recordAssetMove(workspaceId, path, target);
      }
    }
    return moved;
  }

  /**
   * Moves or renames a note, and takes its images with it.
   *
   * The links inside the note are relative to where the note sits — that is
   * what makes them work on github.com — so moving the file one folder across
   * silently repoints every image in it at a path that holds nothing. The
   * rewrite is part of the move rather than a follow-up commit: a note that is
   * moved but not repointed is a broken note, and there is no moment at which
   * anyone would want to see one.
   *
   * Refuses a name another note already has. Writing over it would replace
   * that note here and on GitHub without a word, and it would look like an
   * ordinary rename. `taken` is what the caller knows to exist — the sidebar's
   * tree, which holds notes this device has never opened.
   */
  async renameNote(
    note: Note,
    toPath: string,
    options: {
      movedFolder?: { from: string; to: string };
      taken?: readonly string[];
    } = {},
  ): Promise<Note> {
    if (toPath === note.path) return note;

    // A folder's files were all checked before the first of them moved.
    if (!options.movedFolder) {
      const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
      const others = [...(options.taken ?? []), ...(await this.storedPaths(note.workspaceId))];
      // Changing only the capitals of a name is not a collision with itself.
      const holder = others.find((path) => same(path, toPath) && !same(path, note.path));
      if (holder) throw new PathTakenError(holder);
    }

    const current = await this.db.getNote(note.id);
    const stored = current ?? note;
    const freshNote: Note = {
      ...stored,
      content: rewriteRelativeLinks(stored.content, stored.path, toPath, options),
    };

    const content = isMarkdownPath(stored.path)
      ? serializeDocument(freshNote.content, freshNote.frontmatter)
      : stored.content;
    await this.sync.recordRename(freshNote, toPath, content);
    return { ...freshNote, id: noteId(freshNote.workspaceId, toPath), path: toPath };
  }

  /**
   * Rewrites the links in other notes after something was renamed or moved.
   *
   * Works on the notes held on this device, which is every note that has been
   * read here. Returns the ones that changed, as they now are.
   */
  async retargetLinks(
    workspaceId: string,
    moved: ReadonlyMap<string, string>,
    /** Everything in the notebook now, so a short name is only used if unique. */
    paths: readonly string[],
    /** Notes on screen, whose text may be ahead of what is stored. */
    open: readonly Note[] = [],
  ): Promise<Note[]> {
    const notes = new Map((await this.db.listNotes(workspaceId)).map((note) => [note.path, note]));
    for (const note of open) if (notes.has(note.path)) notes.set(note.path, note);

    const known = [...notes.values()].map((note) => ({
      path: note.path,
      title: deriveTitle(note.content, note.frontmatter.title, note.path),
      aliases: aliasesOf(note.frontmatter),
      content: note.content,
    }));
    const unread = paths
      .filter((path) => isMarkdownPath(path) && !notes.has(path))
      .map((path) => ({ path, title: deriveTitle("", undefined, path), content: "" }));

    const changed: Note[] = [];
    for (const [path, content] of retargetLinks([...known, ...unread], moved)) {
      const note = notes.get(path)!;
      changed.push(await this.saveNote(note, content, note.frontmatter));
    }
    return changed;
  }

  /** The path of every note held on this device for a workspace. */
  private async storedPaths(workspaceId: string): Promise<string[]> {
    return (await this.db.listNotes(workspaceId)).map((note) => note.path);
  }

  /**
   * Stops a folder move that would write over something, before any of it runs.
   *
   * All or nothing, because half a folder moved is worse than either: the
   * person is told which file is in the way while everything is where it was.
   */
  private async refuseCollisions(
    workspaceId: string,
    from: string,
    to: string,
    moving: readonly string[],
    known: readonly string[],
  ): Promise<void> {
    if (to.startsWith(`${from}/`)) throw new Error("A folder cannot be moved inside itself.");

    const remote = await this.gateway.listAllPaths(workspaceId).catch(() => [] as string[]);
    const leaving = new Set(moving);
    const staying = new Map(
      [...known, ...remote, ...(await this.storedPaths(workspaceId))]
        .filter((path) => !leaving.has(path))
        .map((path) => [path.toLowerCase(), path] as const),
    );

    for (const path of moving) {
      const holder = staying.get(`${to}${path.slice(from.length)}`.toLowerCase());
      if (holder) throw new PathTakenError(holder);
    }
  }

  /** Persists the per-note editor mode without queueing a GitHub commit. */
  async setViewMode(note: Note, viewMode: Note["viewMode"]): Promise<void> {
    const stored = await this.db.getNote(note.id);
    if (stored) await this.db.putNote({ ...stored, ...(viewMode ? { viewMode } : {}) });
  }

  /** Every locally known note in a workspace, for search and the command palette. */
  listNotes(workspaceId: string): Promise<Note[]> {
    return this.db.listNotes(workspaceId);
  }

  title(note: Note): string {
    return deriveTitle(note.content, note.frontmatter.title, note.path);
  }
}

/** A rename or a move that would have written over another file. */
export class PathTakenError extends Error {
  constructor(readonly path: string) {
    super(`There is already a file at “${path}”. Choose another name, or move that one first.`);
    this.name = "PathTakenError";
  }
}

/**
 * Whether the sidebar's tree lists this path at all.
 *
 * Markdown and PDF — the same rule the tree itself is built with. Images and
 * everything else travel through the queue too, and correcting the tree with
 * them would put files in the sidebar that it deliberately does not show.
 */
function listed(path: string): boolean {
  return /\.(md|markdown|mdx|pdf)$/i.test(path);
}

export function noteId(workspaceId: string, path: string): string {
  return `${workspaceId}::${path}`;
}

/**
 * The tree without one path, and without any folder that path was the last
 * thing in.
 *
 * Leaving an empty folder behind would be a lie in the other direction: git
 * has no empty directories, so a folder whose every note has been deleted does
 * not exist in the repository either.
 */
function withoutPath(tree: TreeNode[], path: string): TreeNode[] {
  return tree
    .filter((node) => node.path !== path)
    .map((node) => (node.children ? { ...node, children: withoutPath(node.children, path) } : node))
    .filter((node) => node.kind !== "folder" || (node.children?.length ?? 0) > 0);
}

/** The tree with one path added, creating the folders on the way to it. */
function withPath(tree: TreeNode[], path: string): TreeNode[] {
  const segments = path.split("/");
  const name = segments.pop();
  if (!name) return tree;

  const insert = (nodes: TreeNode[], depth: number, prefix: string): TreeNode[] => {
    if (depth === segments.length) {
      if (nodes.some((node) => node.path === path)) return nodes;
      return sortNodes([...nodes, { path, name, kind: "file" as const }]);
    }

    const folderName = segments[depth]!;
    const folderPath = prefix ? `${prefix}/${folderName}` : folderName;
    const existing = nodes.find((node) => node.path === folderPath && node.kind === "folder");

    if (existing) {
      return nodes.map((node) =>
        node === existing
          ? { ...node, children: insert(node.children ?? [], depth + 1, folderPath) }
          : node,
      );
    }

    return sortNodes([
      ...nodes,
      {
        path: folderPath,
        name: folderName,
        kind: "folder" as const,
        children: insert([], depth + 1, folderPath),
      },
    ]);
  };

  return insert(tree, 0, "");
}

/** Folders first, then by name — the order the tree already arrives in. */
function sortNodes(nodes: TreeNode[]): TreeNode[] {
  return [...nodes].sort(compareTreeEntries);
}
