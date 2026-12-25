import { parseDocument } from "@forkleaf/markdown-engine";
import type { NoteFrontmatter } from "@forkleaf/types";

/**
 * A whole note pasted in: its `---` block, and the text below it.
 *
 * Only at the top of a note, where such a block is properties. Further down
 * the same lines may be an example of them.
 */
export function pastedProperties(
  text: string,
  before: string,
): { found: NoteFrontmatter; body: string } | null {
  if (!/^\uFEFF?---[ \t]*\r?\n/.test(text) || !/^\s*(?:#[^\n]*)?\s*$/.test(before)) return null;
  const { frontmatter, content, hadFrontmatter } = parseDocument(text);
  if (!hadFrontmatter || Object.keys(frontmatter).length === 0) return null;
  return { found: frontmatter, body: content.replace(/^\s*\n/, "") };
}
