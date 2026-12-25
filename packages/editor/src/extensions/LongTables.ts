import { Extension } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

/**
 * A table of thousands of rows, laid out a screenful at a time.
 *
 * A browser sizes a table's columns by measuring every cell in it, so one
 * letter typed anywhere on the page cost the whole table again. A long one is
 * marked instead, and the stylesheet gives it even columns and lets the
 * browser skip the rows that are off the screen. Every row is still in the
 * page: it can be searched, selected, copied and edited.
 */

/** Rows from which a table is worth treating differently. */
export const LONG_TABLE_ROWS = 150;

const plainRows = new WeakMap<ProseMirrorNode, boolean>();

/** Even columns only line up when no cell spans two of them. */
function isPlainRow(row: ProseMirrorNode, columns: number): boolean {
  let plain = plainRows.get(row);
  if (plain === undefined) {
    plain = true;
    row.forEach((cell) => {
      if ((cell.attrs.colspan ?? 1) !== 1 || (cell.attrs.rowspan ?? 1) !== 1) plain = false;
    });
    plainRows.set(row, plain);
  }
  return plain && row.childCount === columns;
}

/** How many columns a long table has, or null when it is drawn as usual. */
export function longTableColumns(table: ProseMirrorNode): number | null {
  if (table.type.name !== "table" || table.childCount < LONG_TABLE_ROWS) return null;
  const columns = table.child(0).childCount;
  for (let row = 0; row < table.childCount; row += 1) {
    if (!isPlainRow(table.child(row), columns)) return null;
  }
  return columns;
}

function paint(doc: ProseMirrorNode): DecorationSet {
  const marks: Decoration[] = [];
  doc.forEach((block, at) => {
    const columns = longTableColumns(block);
    if (columns === null) return;
    marks.push(
      Decoration.node(at, at + block.nodeSize, {
        class: "fl-long-table",
        style: `--fl-columns: ${columns}`,
      }),
    );
  });
  return marks.length === 0 ? DecorationSet.empty : DecorationSet.create(doc, marks);
}

const key = new PluginKey<DecorationSet>("forkleaf-long-tables");

export const LongTables = Extension.create({
  name: "forkleafLongTables",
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
