import { Extension } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { textDirection } from "@forkleaf/markdown-engine";

/**
 * Arabic, Hebrew and the like run from right to left.
 *
 * Each block takes the direction of its own first letter, and a paragraph
 * inside a list or a quote its own again, so a note can hold both. Drawn as
 * decorations: the direction is read from the text every time, and nothing
 * about it is written into the file.
 */

/** Direction by node; ProseMirror keeps unchanged nodes, so this is per edit. */
const known = new WeakMap<ProseMirrorNode, "rtl" | "ltr" | null>();

function directionOf(node: ProseMirrorNode): "rtl" | "ltr" | null {
  const cached = known.get(node);
  if (cached !== undefined) return cached;
  const direction = textDirection(node.textContent);
  known.set(node, direction);
  return direction;
}

function paint(doc: ProseMirrorNode): DecorationSet {
  const marks: Decoration[] = [];
  doc.forEach((block, at) => {
    const outer = directionOf(block) ?? "ltr";
    if (block.type.name === "codeBlock") return;
    if (outer === "rtl") marks.push(Decoration.node(at, at + block.nodeSize, { dir: "rtl" }));
    if (block.isTextblock) return;
    block.descendants((node, pos) => {
      if (!node.isTextblock) return true;
      const own = node.type.name === "codeBlock" ? "ltr" : directionOf(node);
      if (own && own !== outer) {
        const from = at + 1 + pos;
        marks.push(Decoration.node(from, from + node.nodeSize, { dir: own }));
      }
      return false;
    });
  });
  return marks.length === 0 ? DecorationSet.empty : DecorationSet.create(doc, marks);
}

const key = new PluginKey<DecorationSet>("forkleaf-direction");

export const TextDirection = Extension.create({
  name: "forkleafDirection",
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
