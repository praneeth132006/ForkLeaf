/**
 * Earlier versions of notes, kept in this browser.
 *
 * GitHub's history covers a connected notebook. A notebook that lives only here
 * had nothing between the last keystroke and the one before it once the tab was
 * closed. So the text is put aside before a stretch of editing changes it, and
 * every few minutes while the editing goes on.
 *
 * A database of its own: "Erase everything on this device" drops every one.
 */

export const VERSIONS_DB = "forkleaf-versions";
/** As long as a deleted note is kept, so neither outlives the other. */
export const KEEP_VERSION_DAYS = 30;
export const KEEP_PER_NOTE = 40;
/** Editing for an hour leaves six versions, not one for each word. */
export const VERSION_EVERY_MS = 10 * 60_000;

export interface NoteVersion {
  id: number;
  /** Workspace and path together, which is how versions are found. */
  note: string;
  /** When the text stopped being the current one. Milliseconds. */
  at: number;
  content: string;
}

const STORE = "versions";
const keyOf = (workspaceId: string, path: string) => `${workspaceId}::${path}`;

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(VERSIONS_DB, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
      store.createIndex("note", "note");
      store.createIndex("at", "at");
    };
    request.onsuccess = () => {
      const db = request.result;
      // Lets another tab erase it.
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error("Versions could not be opened"));
  }).catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

async function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = work(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request ? request.result : undefined);
    transaction.onerror = () => reject(transaction.error ?? new Error("Versions were not stored"));
    transaction.onabort = () => reject(transaction.error ?? new Error("Versions were not stored"));
  });
}

/** Newest first. */
export async function versionsOf(workspaceId: string, path: string): Promise<NoteVersion[]> {
  const found = await run<NoteVersion[]>("readonly", (store) =>
    store.index("note").getAll(keyOf(workspaceId, path)),
  );
  return (found ?? []).sort((a, b) => b.at - a.at || b.id - a.id);
}

export async function keepVersion(
  workspaceId: string,
  path: string,
  content: string,
  now = Date.now(),
): Promise<void> {
  if (!content.trim()) return;
  const known = await versionsOf(workspaceId, path);
  if (known[0]?.content === content) return;
  const surplus = known.slice(KEEP_PER_NOTE - 1).map((version) => version.id);
  await run("readwrite", (store) => {
    store.add({ note: keyOf(workspaceId, path), at: now, content });
    surplus.forEach((id) => store.delete(id));
    const old = IDBKeyRange.upperBound(now - KEEP_VERSION_DAYS * 86_400_000);
    store.index("at").openKeyCursor(old).onsuccess = (event) => {
      const cursor = (event.target as IDBRequest<IDBCursor | null>).result;
      if (!cursor) return;
      store.delete(cursor.primaryKey);
      cursor.continue();
    };
  });
}

/**
 * Drops one note's versions, or a whole notebook's. Encrypting a note must not
 * leave readable copies of it behind.
 */
export async function forgetVersions(workspaceId: string, path?: string): Promise<void> {
  const range =
    path === undefined
      ? IDBKeyRange.bound(keyOf(workspaceId, ""), keyOf(workspaceId, "\uffff"))
      : IDBKeyRange.only(keyOf(workspaceId, path));
  await run("readwrite", (store) => {
    store.index("note").openKeyCursor(range).onsuccess = (event) => {
      const cursor = (event.target as IDBRequest<IDBCursor | null>).result;
      if (!cursor) return;
      store.delete(cursor.primaryKey);
      cursor.continue();
    };
  });
}

/** A renamed note keeps its earlier versions. */
export async function moveVersions(workspaceId: string, from: string, to: string): Promise<void> {
  const found = await versionsOf(workspaceId, from);
  if (found.length === 0) return;
  await run("readwrite", (store) =>
    found.forEach((version) => store.put({ ...version, note: keyOf(workspaceId, to) })),
  );
}
