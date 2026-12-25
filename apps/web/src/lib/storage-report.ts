/** How big a notebook is, and which notes take the room. */

export interface SizedNote {
  path: string;
  title: string;
  bytes: number;
}

const encoder = new TextEncoder();

export function measureNotes(notes: readonly { path: string; title: string; content: string }[]): {
  total: number;
  count: number;
  largest: SizedNote[];
} {
  const sized = notes.map(({ path, title, content }) => ({
    path,
    title,
    bytes: encoder.encode(content).length,
  }));
  return {
    total: sized.reduce((sum, note) => sum + note.bytes, 0),
    count: sized.length,
    largest: [...sized]
      .sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path))
      .slice(0, 10),
  };
}

export function readableSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let size = bytes / 1000;
  let unit = 0;
  while (size >= 999.5 && unit < units.length - 1) {
    size /= 1000;
    unit += 1;
  }
  return `${size < 10 ? size.toFixed(1) : Math.round(size)} ${units[unit]}`;
}

const BACKUP_KEY = "forkleaf:backed-up-at";
/** A month of writing is about as much as anybody would want to lose. */
export const REMIND_AFTER_DAYS = 30;

const keyFor = (workspaceId: string) => `${BACKUP_KEY}:${workspaceId}`;

export function lastBackup(workspaceId: string): number | null {
  try {
    const at = Number(window.localStorage.getItem(keyFor(workspaceId)));
    return at > 0 ? at : null;
  } catch {
    return null;
  }
}

export function markBackup(workspaceId: string, now = Date.now()): void {
  try {
    window.localStorage.setItem(keyFor(workspaceId), String(now));
  } catch {
    // The file was saved all the same; only the date of it is not remembered.
  }
}

/** Whether to say a backup is due: notes only in this browser, and no recent copy. */
export function backupDue(at: number | null, notes: number, now = Date.now()): boolean {
  return notes >= 5 && (at === null || now - at > REMIND_AFTER_DAYS * 86_400_000);
}
