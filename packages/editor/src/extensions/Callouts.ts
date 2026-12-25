import { Extension } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { readCallout } from "@forkleaf/markdown-engine";

/**
 * Callouts and `%% comments %%` in the rich editor.
 *
 * Both stay the text they are in the file. The quote is given its colour and
 * the marker is dimmed, as decorations, so nothing here can change a note.
 */

const COMMENT = /(?<![^\s([>])%%(?!%)[^\n]*?%%/g;

function paint(doc: ProseMirrorNode): DecorationSet {
  const marks: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "codeBlock") return false;
    if (node.type.name === "blockquote") {
      const first = node.firstChild;
      const callout = first?.isTextblock
        ? readCallout(first.textBetween(0, first.content.size, "", "\n"))
        : null;
      if (first && callout) {
        const tone = `fl-callout fl-callout-${callout.tone}`;
        marks.push(Decoration.node(pos, pos + node.nodeSize, { class: tone }));
        marks.push(Decoration.inline(pos + 2, pos + 2 + callout.marker, WRITER_ONLY));
      }
    }
    if (!node.isTextblock) return true;
    // One character for anything that is not text, so offsets stay positions.
    const text = node.textBetween(0, node.content.size, "", "\n");
    if (text.includes("%%")) {
      for (const match of text.matchAll(COMMENT)) {
        const from = pos + 1 + match.index;
        marks.push(Decoration.inline(from, from + match[0].length, WRITER_ONLY));
      }
    }
    return false;
  });
  return marks.length === 0 ? DecorationSet.empty : DecorationSet.create(doc, marks);
}

const WRITER_ONLY = { class: "fl-writer-only" };
const key = new PluginKey<DecorationSet>("forkleaf-callouts");

export const Callouts = Extension.create({
  name: "forkleafCallouts",
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: (_config, state) => paint(state.doc),
          apply: (tr, before) => (tr.docChanged ? paint(tr.doc) : before),
        },
        props: { decorations: (state) => key.getState(state) },
      }),
    ];
  },
});
