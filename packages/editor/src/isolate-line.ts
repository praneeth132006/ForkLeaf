import type { Editor } from "@tiptap/core";
import { TextSelection, type Transaction } from "@tiptap/pm/state";
import type { ResolvedPos } from "@tiptap/pm/model";

/**
 * Make the line the cursor is on into a block of its own.
 *
 * Enter in this editor inserts a hard break rather than splitting the
 * paragraph, so what looks like five lines is one paragraph with four `<br>`s
 * in it. Every block-level command — headings, lists, quotes, code — applies to
 * a *node*, so running one of them from the slash menu on the last line rewrote
 * all five: type `/h1` at the bottom of a paragraph and everything above it
 * became part of the heading.
 *
 * That is a real answer to "what block is the cursor in", and a completely
 * wrong answer to what the writer meant. They pointed at a line. So before a
 * block command runs, the line is separated out: the hard breaks either side of
 * it become real block boundaries, and the command then has exactly the line
 * the writer was looking at to work on.
 *
 * The same is true of a selection: highlighting one line of a paragraph and
 * pressing Heading 3 made a heading of every line in that paragraph, including
 * the link above it that nobody had selected. So the lines the selection
 * covers are separated out too, and the selection is carried across the splits
 * so the command lands on exactly what was highlighted.
 *
 * Inline commands — bold, a link, an image — must not do this, or asking for
 * bold would silently break a paragraph in three.
 *
 * Returns true if the document changed.
 */
export function isolateCurrentLine(editor: Editor): boolean {
  const { tr } = editor.state;
  if (!isolateLineIn(tr)) return false;

  editor.view.dispatch(tr);
  return true;
}

/** The same, as a step inside a transaction that goes on to do more. */
export function isolateLineIn(tr: Transaction): boolean {
  const { $from, $to } = tr.selection;

  if (!$from.parent.isTextblock || !$to.parent.isTextblock) return false;

  // The breaks bounding the lines the selection touches. Either may be absent:
  // it can start on the first line of its block and end on the last of its own.
  const before = breaksIn($from)
    .filter((position) => position < $from.pos)
    .pop();
  const after = breaksIn($to).find((position) => position >= $to.pos);

  if (before === undefined && after === undefined) return false;

  const { from, to } = tr.selection;

  // The later split first. Splitting at `before` would shift everything after
  // it, and then `after` would point one node to the left of the break it was
  // measured from.
  if (after !== undefined) {
    tr.delete(after, after + 1);
    tr.split(after);
  }

  if (before !== undefined) {
    tr.delete(before, before + 1);
    tr.split(before);
  }

  // Where the selection ends up is counted, not mapped. On an empty line the
  // caret sits exactly on a split, and mapping it across puts it in the block
  // next door: `/h2` on a blank line made a heading of the text below it.
  //
  // The split after the selection moves nothing before it. The one before it
  // swaps a break (one position) for a block boundary (two), so everything
  // selected moves along by one.
  const shift = before === undefined ? 0 : 1;
  tr.setSelection(TextSelection.create(tr.doc, from + shift, to + shift));
  return true;
}

/** Absolute positions of the hard breaks in the block a position sits in. */
function breaksIn($position: ResolvedPos): number[] {
  const start = $position.start();
  const breaks: number[] = [];

  $position.parent.forEach((child, offset) => {
    if (child.type.name === "hardBreak") breaks.push(start + offset);
  });

  return breaks;
}
