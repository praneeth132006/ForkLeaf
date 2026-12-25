/**
 * Which mark a bullet gets when Rich view writes a list.
 *
 * A note that already uses `*` keeps using it: a changed list used to come
 * back in dashes, which made one new item look like a rewritten list. A note
 * with no list yet gets the mark chosen in Settings.
 */
const KEY = "forkleaf:list-marker";

export const LIST_MARKERS = ["-", "*", "+"] as const;
export type ListMarker = (typeof LIST_MARKERS)[number];

export function listMarkerFor(source: string): ListMarker {
  let fence: string | null = null;
  for (const line of source.split("\n")) {
    const mark = /^\s*(```|~~~)/.exec(line)?.[1];
    if (mark) fence = fence === null ? mark : fence === mark ? null : fence;
    if (fence !== null || mark) continue;
    // `* * *` and `- - -` are lines across the page.
    if (/^\s*([-*+])(?:\s*\1){2,}\s*$/.test(line)) continue;
    const found = /^\s{0,3}([-*+])\s+\S/.exec(line)?.[1];
    if (found) return found as ListMarker;
  }
  try {
    const chosen = window.localStorage.getItem(KEY) as ListMarker;
    return LIST_MARKERS.includes(chosen) ? chosen : "-";
  } catch {
    return "-";
  }
}
