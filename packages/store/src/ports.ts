import type {
  LocalAsset,
  Note,
  PdfTextEntry,
  PendingChange,
  TreeNode,
  Workspace,
} from "@forkleaf/types";

/**
 * Ports the sync engine depends on.
 *
 * Keeping these as interfaces rather than concrete imports is what lets the
 * engine be tested in Node against in-memory fakes, while the browser wires it
 * to IndexedDB and to a server route that holds the GitHub token.
 */

/** Local durable storage. Implemented by IndexedDB in the browser. */
export interface LocalDatabase {
  /**
   * False when this store is thrown away with the tab.
   *
   * The in-memory implementation is a fallback for browsers that refuse
   * IndexedDB; the UI reads this so it can warn instead of quietly losing
   * whatever gets written.
   */
  readonly persistent: boolean;

  getNote(id: string): Promise<Note | undefined>;
  putNote(note: Note): Promise<void>;
  /**
   * Changes a stored note in one step, so a save landing at the same moment is
   * never written over by a copy read just before it. Does nothing when the
   * note is not stored.
   */
  updateNote(id: string, change: (note: Note) => Note): Promise<void>;
  deleteNote(id: string): Promise<void>;
  listNotes(workspaceId: string): Promise<Note[]>;

  getWorkspace(id: string): Promise<Workspace | undefined>;
  putWorkspace(workspace: Workspace): Promise<void>;
  deleteWorkspace(id: string): Promise<void>;
  listWorkspaces(): Promise<Workspace[]>;

  listQueue(workspaceId?: string): Promise<PendingChange[]>;
  putQueueItem(item: PendingChange): Promise<void>;
  deleteQueueItem(id: string): Promise<void>;

  getTreeCache(workspaceId: string): Promise<TreeNode[] | undefined>;
  /** The cached tree with the version of the repository it was read from. */
  getTreeRecord(workspaceId: string): Promise<TreeRecord | undefined>;
  putTreeCache(workspaceId: string, tree: TreeNode[], version?: string): Promise<void>;

  getAsset(id: string): Promise<LocalAsset | undefined>;
  putAsset(asset: LocalAsset): Promise<void>;
  deleteAsset(id: string): Promise<void>;
  listAssets(workspaceId: string): Promise<LocalAsset[]>;

  getPdfText(id: string): Promise<PdfTextEntry | undefined>;
  putPdfText(entry: PdfTextEntry): Promise<void>;
  deletePdfText(id: string): Promise<void>;
  listPdfText(workspaceId: string): Promise<PdfTextEntry[]>;

  getMeta<T>(key: string): Promise<T | undefined>;
  putMeta<T>(key: string, value: T): Promise<void>;
  deleteMeta(key: string): Promise<void>;
}

/** A repository's file tree as it was last read. */
export interface TreeRecord {
  tree: TreeNode[];
  /** The commit it was read at. Absent on trees cached before this was kept. */
  version?: string;
}

export interface RemoteCommitInput {
  workspaceId: string;
  message: string;
  squashWindowMs: number;
  changes: {
    op: "upsert" | "delete" | "rename" | "move";
    path: string;
    toPath?: string;
    content?: string;
    /** How `content` is encoded. Images are base64; notes are text. */
    encoding?: "utf8" | "base64";
  }[];
}

export interface RemoteCommitResult {
  sha: string;
  blobShas: Record<string, string>;
  squashed: boolean;
}

/**
 * The GitHub side, as seen from the browser.
 *
 * In the real app every method is an authenticated request to our own server,
 * which holds the OAuth token — the browser never sees it.
 */
export interface RemoteGateway {
  listTree(workspaceId: string): Promise<TreeNode[]>;
  /**
   * The tree, or only the news that it has not changed since `known`.
   *
   * Optional: without it every refresh is a full `listTree`.
   */
  listTreeSince?(
    workspaceId: string,
    known: string | null,
  ): Promise<{ version: string; tree: TreeNode[] } | { version: string; unchanged: true }>;
  /**
   * Every file in the repository, notes and images alike.
   *
   * `listTree` is the notebook — Markdown only — which is the right answer for
   * the sidebar and the wrong one for anything that has to act on a folder as
   * a whole. A folder holds the pictures its notes use, and deleting or moving
   * only the Markdown leaves those behind in a directory nothing points at any
   * more.
   */
  listAllPaths(workspaceId: string): Promise<string[]>;
  readFile(workspaceId: string, path: string): Promise<{ content: string; sha: string } | null>;
  /** Many files at once, by the SHA the tree gives them. Missing ones are left out. */
  readBlobs?(workspaceId: string, shas: readonly string[]): Promise<Record<string, string>>;
  commit(input: RemoteCommitInput): Promise<RemoteCommitResult>;
}
