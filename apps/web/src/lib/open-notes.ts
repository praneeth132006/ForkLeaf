import type { Note } from "@forkleaf/types";

/**
 * What happens to the open tabs when a note arrives.
 *
 * Notes arrive late: a saved copy is shown at once and GitHub's answer follows
 * whenever it follows. By then the reader may have typed, closed the tab or
 * opened another, so each of these takes the tabs as they are *now* rather
 * than as they were when the note was asked for.
 */

/** The tabs with this note among them, dropping the oldest past the limit. */
export function withTab(open: readonly Note[], note: Note, limit: number): Note[] {
  // Already there — opened twice in quick succession. The one on screen may
  // hold writing, so it is the one that stays.
  if (open.some((candidate) => candidate.path === note.path)) return [...open];
  return [...open, note].slice(-limit);
}

/**
 * The tabs with GitHub's copy in place of the one that was `shown`.
 *
 * Only if that is still exactly what is on screen. A note edited since, saved
 * or not, is newer than the answer to a question asked before the edit.
 */
export function withFreshCopy(open: Note[], shown: Note, latest: Note): Note[] {
  if (latest.dirty) return open;
  const index = open.findIndex((note) => note.id === shown.id);
  const current = open[index];
  if (!current || current.dirty || current.content !== shown.content) return open;
  return open.map((note, at) => (at === index ? latest : note));
}

/**
 * The tabs with what another browser tab just stored in place of `shown`.
 *
 * Unsaved-to-GitHub text is fair game here, unlike above: both tabs write to
 * the same storage, so what is stored *is* the latest version. Anything typed
 * here since `shown` was read is newer still, and stays.
 *
 * `arrived` is the text the other tab's previous save brought. Two saves in
 * quick succession are both answered before the first is on screen, and the
 * second was dropped for finding the first one there instead of `shown`.
 */
export function withOtherTabCopy(
  open: Note[],
  shown: Note,
  stored: Note,
  arrived?: string,
): Note[] {
  return open.map((note) =>
    note.id === shown.id && (note.content === shown.content || note.content === arrived)
      ? stored
      : note,
  );
}

/** The tabs with a restored note put back where it was in the strip. */
export function withRestoredTab(open: readonly Note[], note: Note, order: string[]): Note[] {
  if (open.some((candidate) => candidate.path === note.path)) return [...open];
  const rank = (path: string) => {
    const index = order.indexOf(path);
    return index === -1 ? order.length : index;
  };
  return [...open, note].sort((a, b) => rank(a.path) - rank(b.path));
}
