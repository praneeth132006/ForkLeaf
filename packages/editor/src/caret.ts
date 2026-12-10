import { TextSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

/**
 * Puts the caret on a line below whatever was just inserted, making one if the
 * document has nothing there.
 *
 * Blocks that are not text — a pasted screenshot, an embedded video, a diagram
 * — leave the selection *on the node* once they are inserted, so the next
 * keystroke replaces the thing that was just added. Pasting a picture into a
 * note is almost always followed by writing about the picture, and having to
 * know to click below it first is a rule nobody should have to learn.
 *
 * `after` is the position immediately following the inserted node.
 */
export function caretBelow(view: EditorView, after: number): void {
  const { state } = view;
  const target = Math.min(Math.max(after, 0), state.doc.content.size);
  const $after = state.doc.resolve(target);

  /**
   * Three cases, in the order they actually come up.
   *
   * Inserting a block into a paragraph splits it, and the position just after
   * the insertion is then already inside the remainder — an empty line below
   * the picture, which is where the caret belongs and where it now goes.
   * Arithmetic on node sizes got this wrong by exactly the split's two tokens,
   * which is how the caret ended up on the line *above* a pasted screenshot.
   */
  if ($after.parent.isTextblock) {
    view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, target)).scrollIntoView());
    return;
  }

  // A block boundary with something writable underneath: go into it.
  const next = $after.nodeAfter;
  if (next?.isTextblock) {
    view.dispatch(
      state.tr.setSelection(TextSelection.create(state.doc, target + 1)).scrollIntoView(),
    );
    return;
  }

  // Nothing to write in — the end of the note, or another block. Deliberately
  // not searching further down the document: the next textblock might be
  // inside a code block, and typing prose into one is worse than making a
  // line.
  const paragraph = state.schema.nodes.paragraph;
  if (!paragraph) return;

  const tr = state.tr.insert(target, paragraph.create());
  tr.setSelection(TextSelection.create(tr.doc, target + 1));
  view.dispatch(tr.scrollIntoView());
}

/**
 * How close the caret may come to the top and bottom of the screen before the
 * note scrolls, in pixels.
 *
 * ProseMirror's default is a few pixels, which let the line being written sit
 * on the very bottom edge of the window — or, after a paste, just under it.
 * Writing at the bottom of a screen with nothing visible below the caret is
 * writing into a wall; this keeps a band of room under it.
 */
export const CARET_ROOM = { top: 80, right: 0, bottom: 160, left: 0 };

/**
 * Keeps the caret on screen when the note changes height around it.
 *
 * The line being written stays put on the screen as long as the writer is
 * writing: whenever the note grows or shrinks — a picture finishing loading,
 * a diagram drawing itself, a sync rewriting the note — and the caret was in
 * view just before, it is scrolled back into view.
 *
 * This used to be an eight-second window after each paste. A screenshot that
 * took longer than that to load — a large one, or one in a note synced with a
 * repository, which re-renders once the commit lands — grew after the window
 * had closed and pushed the caret off the bottom of the screen, where typing
 * carried on out of sight.
 *
 * "Was in view" is what lets the writer scroll away to read something else:
 * once the caret is off screen by their own scrolling, nothing pulls them back
 * until they type.
 *
 * Returns a function that stops it.
 */
export function keepCaretInView(view: EditorView): () => void {
  const dom = view.dom as HTMLElement;
  const scroller = scrollParentOf(dom);
  if (!scroller || typeof ResizeObserver === "undefined") return () => {};

  let caretWasVisible = true;
  let frame = 0;

  const caretVisible = (): boolean => {
    try {
      const caret = view.coordsAtPos(view.state.selection.head);
      const box = scroller.getBoundingClientRect();
      return caret.bottom > box.top && caret.top < box.bottom;
    } catch {
      return false;
    }
  };
  const measure = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      caretWasVisible = caretVisible();
    });
  };
  const follow = () => {
    if ((view as { isDestroyed?: boolean }).isDestroyed) return;
    if (!view.hasFocus() || !caretWasVisible) return;
    view.dispatch(view.state.tr.scrollIntoView());
  };

  const growth = new ResizeObserver(follow);
  growth.observe(dom);
  scroller.addEventListener("scroll", measure, { passive: true });
  dom.addEventListener("keyup", measure);
  dom.addEventListener("mouseup", measure);

  return () => {
    cancelAnimationFrame(frame);
    growth.disconnect();
    scroller.removeEventListener("scroll", measure);
    dom.removeEventListener("keyup", measure);
    dom.removeEventListener("mouseup", measure);
  };
}

function scrollParentOf(element: HTMLElement): HTMLElement | null {
  let node = element.parentElement;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (/(auto|scroll)/.test(overflowY)) return node;
    node = node.parentElement;
  }
  return null;
}
