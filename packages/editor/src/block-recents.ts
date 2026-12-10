/**
 * Which blocks this person actually reaches for.
 *
 * The blocks menu offers around thirty things and most people use three of
 * them. Ordering it by what you last chose costs one list of ids and turns a
 * scan into a glance.
 *
 * Deliberately "recent" rather than "most used": a frequency count calcifies,
 * so the block you leaned on in March outranks the one you have reached for
 * every day this week. Recency forgets, which is the behaviour you want from
 * something that quietly reorders a menu under your hands.
 */

const KEY = "forkleaf:block-recents";

/** How many to remember. Enough to cover a working habit, short enough that
 *  the group stays glanceable and does not become a second full menu. */
export const MAX_RECENTS = 4;

/** Reads the remembered ids, newest first. Never throws. */
export function readRecents(storage: Storage | undefined = safeStorage()): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Anything could be in storage — another tab, an older build, a person
    // with the console open. Keep only what this code can use.
    return parsed.filter((id): id is string => typeof id === "string").slice(0, MAX_RECENTS);
  } catch {
    return [];
  }
}

/** Records a choice and returns the new list, newest first. Never throws. */
export function rememberBlock(
  id: string,
  storage: Storage | undefined = safeStorage(),
): string[] {
  const next = [id, ...readRecents(storage).filter((other) => other !== id)].slice(0, MAX_RECENTS);
  if (storage) {
    try {
      storage.setItem(KEY, JSON.stringify(next));
    } catch {
      // A full or disabled store is not worth failing an insertion over: the
      // menu still works, it just will not remember this one.
    }
  }
  return next;
}

/**
 * `localStorage`, or nothing where it cannot be had.
 *
 * Server rendering has no `window`, and a browser in private mode can throw
 * on the *getter* rather than on use, so reaching for it is itself guarded.
 */
function safeStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
