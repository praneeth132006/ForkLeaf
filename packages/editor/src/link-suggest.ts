import { foldForSearch } from "@forkleaf/markdown-engine";
import type { LinkBridge } from "./links";

/**
 * What to offer while a link or a tag is being typed.
 *
 * `[[` lists the notes, `[[Note#` its headings and `#t` the tags already in
 * use. The rules are here, away from both editors, so Rich and Source agree
 * and neither needs a browser to be tested.
 */
export interface LinkQuery {
  kind: "note" | "heading" | "tag";
  /** What has been typed so far. */
  query: string;
  /** Where the typed text starts, as an offset into the text before the caret. */
  from: number;
  /** The note whose headings are wanted. Empty for the note being written. */
  target?: string;
}

export interface LinkSuggestion {
  label: string;
  /** Where it is, when the name alone does not say. */
  detail: string;
  /** What replaces the typed text. */
  insert: string;
}

const LIMIT = 12;

export function readLinkQuery(before: string): LinkQuery | null {
  const link = /\[\[([^[\]|\n]*)$/.exec(before);
  if (link) {
    const typed = link[1]!;
    const hash = typed.indexOf("#");
    const start = before.length - typed.length;
    if (hash === -1) return { kind: "note", query: typed, from: start };
    return {
      kind: "heading",
      query: typed.slice(hash + 1),
      from: start + hash + 1,
      target: typed.slice(0, hash).trim(),
    };
  }

  // One letter at least: a bare `#` is the start of a heading.
  const tag = /(?:^|[\s(])#(\p{L}[\p{L}\p{M}\p{N}_/-]*)$/u.exec(before);
  if (tag) return { kind: "tag", query: tag[1]!, from: before.length - tag[1]!.length };
  return null;
}

export function suggestLinks(query: LinkQuery, bridge: LinkBridge | undefined): LinkSuggestion[] {
  const needle = foldForSearch(query.query.trim());

  if (query.kind === "tag") {
    const tags = bridge?.tags?.() ?? [];
    return ranked(tags, needle, (tag) => [tag])
      .filter((tag) => tag !== query.query)
      .map((tag) => ({ label: `#${tag}`, detail: "", insert: tag }));
  }

  if (query.kind === "heading") {
    const headings = bridge?.headings?.(query.target ?? "") ?? [];
    return ranked(headings, needle, (heading) => [heading]).map((heading) => ({
      label: heading,
      detail: "",
      // These end the link, so a heading holding one is linked without it.
      insert: heading.replace(/[[\]|]/g, "").trim(),
    }));
  }

  const notes = bridge?.notes?.() ?? [];
  return ranked(notes, needle, (note) => [note.title, ...note.aliases, note.path]).map((note) => ({
    label: note.title,
    detail: note.path,
    insert: note.insert(),
  }));
}

/** Names starting with what was typed, then those with a word that does, then any match. */
function ranked<T>(items: readonly T[], needle: string, names: (item: T) => string[]): T[] {
  if (!needle) return items.slice(0, LIMIT);
  const buckets: T[][] = [[], [], [], []];
  for (const item of items) {
    let best = 4;
    names(item).forEach((name, index) => {
      const folded = foldForSearch(name);
      const at = folded.indexOf(needle);
      if (at === -1) return;
      const rank = at === 0 ? 0 : /[\s/_-]/.test(folded[at - 1]!) ? 1 : 2;
      best = Math.min(best, index === 0 ? rank : Math.min(3, rank + 1));
    });
    if (best < 4) buckets[best]!.push(item);
  }
  return buckets.flat().slice(0, LIMIT);
}
