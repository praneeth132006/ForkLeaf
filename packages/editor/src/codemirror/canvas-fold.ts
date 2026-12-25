import { codeFolding, foldEffect } from "@codemirror/language";
import type { EditorState, Extension } from "@codemirror/state";
import { EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";

/**
 * A board's data folded to one line.
 *
 * A ```canvas block is hundreds of lines of coordinates that nobody edits by
 * hand, sitting between two paragraphs. It is folded when the note opens and
 * when a board arrives; the arrow beside it, or a click, unfolds it.
 */
export function canvasBlocks(state: EditorState): { from: number; to: number }[] {
  const blocks: { from: number; to: number }[] = [];
  let open: { at: number; fence: string; canvas: boolean } | null = null;
  for (let number = 1; number <= state.doc.lines; number += 1) {
    const line = state.doc.line(number);
    const mark = /^ {0,3}(`{3,}|~{3,})[ \t]*([\w-]*)/.exec(line.text);
    if (!mark) continue;
    if (!open) open = { at: line.to, fence: mark[1]!, canvas: mark[2] === "canvas" };
    else if (mark[1]!.startsWith(open.fence) && !mark[2]) {
      if (open.canvas && line.from - open.at > 200) blocks.push({ from: open.at, to: line.to });
      open = null;
    }
  }
  return blocks;
}

const foldOnArrival = ViewPlugin.fromClass(
  class {
    constructor(private view: EditorView) {
      this.fold();
    }
    update(update: ViewUpdate) {
      let arrived = false;
      update.changes.iterChanges((_fromA, _toA, _fromB, _toB, inserted) => {
        if (inserted.length > 200 && inserted.toString().includes("```canvas")) arrived = true;
      });
      if (arrived) this.fold();
    }
    /** After this update, because a view cannot be changed while it is changing. */
    fold() {
      queueMicrotask(() => {
        if (!this.view.dom.isConnected && !this.view.dom.parentNode) return;
        const blocks = canvasBlocks(this.view.state);
        if (blocks.length > 0) {
          this.view.dispatch({ effects: blocks.map((block) => foldEffect.of(block)) });
        }
      });
    }
  },
);

export function canvasFolding(): Extension {
  return [
    codeFolding({
      preparePlaceholder: (state, range) =>
        /canvas\s*$/.test(state.doc.lineAt(range.from).text)
          ? " board, folded — click to open"
          : "…",
      placeholderDOM: (_view, onclick, words: string) => {
        const element = document.createElement("span");
        element.className = "cm-foldPlaceholder";
        element.textContent = words;
        element.setAttribute("role", "button");
        element.setAttribute("aria-label", "Unfold");
        element.onclick = onclick;
        return element;
      },
    }),
    foldOnArrival,
  ];
}
