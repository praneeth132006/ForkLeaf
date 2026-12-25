import type { Note } from "@forkleaf/types";
import { serializeDocument } from "@forkleaf/markdown-engine";

/**
 * A note as Markdown to paste somewhere else: the file, with its properties,
 * but not the times ForkLeaf keeps in it. When somebody was writing is not
 * something they chose to hand over.
 */
export function markdownToCopy(note: Pick<Note, "content" | "frontmatter">): string {
  const chosen = { ...note.frontmatter };
  delete chosen.created;
  delete chosen.updated;
  return serializeDocument(note.content, chosen);
}
