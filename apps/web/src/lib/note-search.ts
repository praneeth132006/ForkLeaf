import { aliasesOf, deriveTitle, extractTags } from "@forkleaf/markdown-engine";
import { SearchIndex, type SearchHit } from "@forkleaf/store";
import type { Note } from "@forkleaf/types";

/**
 * Searching inside the notes from ⌘K.
 *
 * One index, kept between openings and brought up to date by what changed, so
 * the second search of a large notebook does not read all of it again.
 */
const index = new SearchIndex();
const indexed = new Map<string, Note>();

export function searchNotes(notes: readonly Note[], query: string, limit = 30): SearchHit[] {
  const live = new Set<string>();
  for (const note of notes) {
    live.add(note.id);
    const known = indexed.get(note.id);
    if (known?.content === note.content && known.frontmatter === note.frontmatter) continue;
    indexed.set(note.id, note);
    index.add({
      id: note.id,
      workspaceId: note.workspaceId,
      path: note.path,
      title: deriveTitle(note.content, note.frontmatter.title, note.path),
      // An alias is a name for the note, so it counts like one.
      tags: [...extractTags(note.content, note.frontmatter.tags), ...aliasesOf(note.frontmatter)],
      content: note.content,
    });
  }
  for (const id of indexed.keys()) {
    if (live.has(id)) continue;
    indexed.delete(id);
    index.remove(id);
  }
  return index.search(query, { limit });
}
