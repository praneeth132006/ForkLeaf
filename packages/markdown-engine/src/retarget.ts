import { basename, isMarkdownPath, normalizePath, stripExtension } from "./paths";
import { mapRelativeTargets, relativeFromNote, resolveFromNote } from "./relocate";
import { createLinkResolver, extractWikilinks, type LinkSource } from "./wikilinks";

/**
 * Keeping the links *to* a note working when it gets a new name.
 *
 * A link names its target, so a rename used to leave every `[[old name]]` in
 * the notebook pointing at a note that no longer existed. Each link that would
 * stop finding its note, or start finding a different one, is rewritten to the
 * new name. Links that still work — by title, by alias, or because only the
 * folder changed — are left exactly as they are, so a rename touches as few
 * notes as it can.
 */
export function retargetLinks(
  /** Every note as it is *after* the move. */
  notes: readonly LinkSource[],
  /** Old path → new path, for everything that moved. */
  moved: ReadonlyMap<string, string>,
): Map<string, string> {
  const previously = new Map([...moved].map(([from, to]) => [to, from] as const));
  const after = createLinkResolver(notes);
  const before = createLinkResolver(
    notes.map((note) => ({ ...note, path: previously.get(note.path) ?? note.path })),
  );

  const nameFor = (path: string, written: string): string => {
    const named = (value: string) =>
      isMarkdownPath(written) || !isMarkdownPath(path) ? value : stripExtension(value);
    const short = named(basename(path));
    // The name alone reads better, as long as it finds the right note.
    if (!written.includes("/") && after(short)?.path === path) return short;
    return named(path);
  };

  const changed = new Map<string, string>();
  for (const note of notes) {
    let content = note.content;

    // Last first, so the offsets of the ones before stay right.
    for (const link of extractWikilinks(content).reverse()) {
      const was = before(link.target)?.path;
      if (!was) continue;
      const now = moved.get(was) ?? was;
      if (after(link.target)?.path === now) continue;
      const open = content.indexOf("[[", link.start) + 2;
      const rest = content.slice(open).replace(/^[^|#\]]*/, nameFor(now, link.target));
      content = content.slice(0, open) + rest;
    }

    content = mapRelativeTargets(content, (target) => {
      const to = moved.get(normalizePath(resolveFromNote(note.path, target)));
      return to === undefined ? null : relativeFromNote(note.path, to);
    });

    if (content !== note.content) changed.set(note.path, content);
  }
  return changed;
}
