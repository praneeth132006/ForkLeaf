import { Extension } from "@tiptap/core";
import type { Editor } from "@tiptap/core";

/**
 * When the `/` block menu should be open.
 *
 * The menu's *contents* live in `insert-actions`, which is the single list the
 * toolbar, the rich-text menu and the raw-markdown menu all read. This file
 * once carried a second, parallel list of commands, and the two had already
 * drifted — the older one still inserted images through a `window.prompt`. Only
 * the trigger rules belong here.
 */

/**
 * Tracks whether a slash menu should be open.
 *
 * The trigger rules live here rather than in the React component so they can be
 * unit tested: the menu opens on `/` at the start of an empty-ish paragraph and
 * closes as soon as the query stops matching anything.
 */
export interface SlashState {
  active: boolean;
  query: string;
  /** Document position of the `/` character. */
  from: number;
}

export function readSlashState(editor: Editor): SlashState {
  const { state } = editor;
  const { $from, empty } = state.selection;

  if (!empty) return { active: false, query: "", from: 0 };

  // Only consider the text between the start of the block and the cursor.
  //
  // Leaf nodes are rendered as "\n" rather than the object-replacement
  // character, because in this editor the leaf that matters is a hard break —
  // Enter makes a line inside the paragraph rather than splitting it, so a note
  // reads `<p>first line<br>/</p>`. Rendered as "￼" the break was a non-space
  // character, the `/` after it looked mid-word, and the menu refused to open
  // on every line except the first one in a block. Which is to say: it refused
  // to open essentially always.
  //
  // A one-character placeholder is required, not incidental. Positions count a
  // leaf node as 1, and `from` below is derived from an index into this string;
  // a placeholder of any other length would slide the deletion range.
  const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, "\n");
  const slashIndex = textBefore.lastIndexOf("/");
  if (slashIndex === -1) return { active: false, query: "", from: 0 };

  // A slash mid-word (as in a URL or a path) should not open the menu.
  const charBefore = slashIndex > 0 ? textBefore[slashIndex - 1] : "";
  if (charBefore && !/\s/.test(charBefore)) return { active: false, query: "", from: 0 };

  const query = textBefore.slice(slashIndex + 1);
  // "/numbered list" is still a query. A space not followed by a word is not
  // yet, and past three words it is prose; the menu closes itself as soon as
  // nothing matches.
  if (query !== "" && !/^\S+(?: \S+){0,2}$/.test(query))
    return { active: false, query: "", from: 0 };

  return {
    active: true,
    query,
    from: $from.start() + slashIndex,
  };
}

/** No-op extension kept so the menu can later attach ProseMirror plugins. */
export const SlashCommands = Extension.create({
  name: "slashCommands",
});
