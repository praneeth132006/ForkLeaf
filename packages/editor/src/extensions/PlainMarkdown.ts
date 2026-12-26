import TiptapText from "@tiptap/extension-text";
import TiptapHardBreak from "@tiptap/extension-hard-break";
import { Extension } from "@tiptap/core";
import { Table as TiptapTable } from "@tiptap/extension-table";
import type { Node as ProseNode } from "@tiptap/pm/model";

/**
 * How text, line breaks and tables are written to the file.
 *
 * The serialiser escapes anything that could be read as formatting. That is
 * right for a stray asterisk and wrong for the things people write on purpose:
 * `[^1]`, `[[a note]]`, `[!tip]` and `<kbd>` came back as `\[^1\]`, `\[\[…`,
 * and `&lt;kbd&gt;` as soon as the paragraph around them was edited.
 */

/** The parts of the serialiser's state used here. */
interface State {
  out: string;
  inTable: boolean;
  atBlockStart: boolean;
  text: (text: string, escape?: boolean) => void;
  write: (text?: string) => void;
  render: (node: ProseNode, parent: ProseNode, index: number) => void;
  renderInline: (node: ProseNode) => void;
  /** Bold and the like, by where it is in `out`, until its spaces are tidied. */
  inlines: { start: number; end?: number }[];
  ensureNewLine: () => void;
  closeBlock: (node: ProseNode) => void;
}

/** Tags people write by hand in notes. Anything else in angle brackets is text. */
const TAGS =
  "a|abbr|b|big|br|center|cite|code|dd|del|details|dfn|div|dl|dt|em|figcaption|figure|font|hr|i|iframe|img|ins|kbd|li|mark|ol|p|picture|pre|q|s|samp|small|source|span|strike|strong|sub|summary|sup|table|tbody|td|th|thead|time|tr|tt|u|ul|var|video|wbr";

const ON_PURPOSE = new RegExp(
  [
    String.raw`\[\[[^\n\[\]]+\]\]`,
    String.raw`\[\^[^\s\[\]]+\]`,
    String.raw`<!--[\s\S]*?(?:-->|$)`,
    String.raw`</?(?:${TAGS})(?:\s[^<>]*)?/?>`,
  ].join("|"),
  "gi",
);

/** `[!note]`, `[!tip]-`: what makes a quote a callout. */
const CALLOUT = /^\[![\w-]+\][+-]?/;

/** Angle brackets and entities that would vanish if they were written bare. */
const visible = (text: string) =>
  text.replace(/&(?=#?\w+;)/g, "&amp;").replace(/<(?=[a-z/!?])/gi, "&lt;");

function writeText(state: State, text: string) {
  const plain = (part: string) => {
    if (part) state.text(visible(part));
  };
  let from = 0;
  const callout = state.atBlockStart ? CALLOUT.exec(text) : null;
  if (callout) {
    state.text(callout[0], false);
    state.atBlockStart = false;
    from = callout[0].length;
  }
  for (const match of text.slice(from).matchAll(ON_PURPOSE)) {
    const at = match.index + (callout?.[0].length ?? 0);
    plain(text.slice(from, at));
    state.text(match[0], false);
    state.atBlockStart = false;
    from = at + match[0].length;
  }
  plain(text.slice(from));
}

export const Text = TiptapText.extend({
  addStorage() {
    return {
      markdown: {
        serialize: (state: State, node: ProseNode) => writeText(state, node.text ?? ""),
        parse: {},
      },
    };
  },
});

/**
 * A line break is a newline.
 *
 * CommonMark wants a backslash before it. The parser runs with `breaks` on, so
 * a bare newline already reads back as a break, and the backslash only put one
 * at the end of every line of somebody's file. In a table a newline would end
 * the row, so there it is `<br>`.
 */
export const HardBreak = TiptapHardBreak.extend({
  addStorage() {
    return {
      markdown: {
        serialize(state: State, node: ProseNode, parent: ProseNode, index: number) {
          for (let i = index + 1; i < parent.childCount; i += 1) {
            if (parent.child(i).type === node.type) continue;
            state.write(state.inTable ? "<br>" : "\n");
            return;
          }
        },
        parse: { setup: teach("line-break", readLineBreaks) },
      },
    };
  },
});

/**
 * A list with both bullets and checkboxes in it.
 *
 * A task list can only hold tasks, so the plain items used to be wrapped in a
 * task each and showed an empty box nobody wrote. The list is cut where it
 * changes from one kind to the other instead.
 */
export const MixedTaskList = Extension.create({
  name: "mixedTaskList",
  // After the lists themselves have marked up what they found.
  priority: 10,
  addStorage() {
    return {
      markdown: {
        parse: {
          updateDOM(element: HTMLElement) {
            const isTask = (item: Element | undefined) =>
              item?.classList.contains("task-list-item") ?? false;
            for (const list of element.querySelectorAll(".contains-task-list")) {
              const items = [...list.children];
              let run: Element | null = null;
              items.forEach((item, at) => {
                if (!run || isTask(item) !== isTask(items[at - 1])) {
                  run = list.cloneNode() as Element;
                  if (!isTask(item)) {
                    run.removeAttribute("class");
                    run.removeAttribute("data-type");
                  }
                  list.before(run);
                }
                run.append(item);
              });
              list.remove();
            }
          },
        },
      },
    };
  },
});

const DELIMITER: Record<string, string> = { left: ":---", center: ":---:", right: "---:" };

/**
 * One cell on one line, with the pipes in it kept from ending it.
 *
 * Bold is tidied when the piece after it is written, going by where the bold
 * was in `out`. Taking a cell's text back out before that left the tidying to
 * the next cell, where it cut letters out of whatever was there instead: "in
 * Caido" was saved as "in ido". So each cell finishes its own, and the space
 * written to make it do that is trimmed off again.
 */
function cellText(state: State, cell: ProseNode): string {
  const parts: string[] = [];
  cell.descendants((node) => {
    if (!node.isTextblock) return true;
    const start = state.out.length;
    const outside = state.inlines;
    state.inlines = [];
    if (node.childCount > 0) state.renderInline(node);
    for (let left = state.inlines.length; left > 0; left -= 1) {
      state.render(node.type.schema.text(" "), node, node.childCount);
    }
    state.inlines = outside;
    parts.push(state.out.slice(start).trim());
    state.out = state.out.slice(0, start);
    return false;
  });
  return parts.filter(Boolean).join("<br>").replace(/\n/g, "<br>").replace(/\\?\|/g, "\\|");
}

/**
 * A row's cells and the marks for its columns, as they were last written.
 * ProseMirror keeps a row that was not edited, so in a table of thousands one
 * letter writes one row again.
 */
const writtenRows = new WeakMap<ProseNode, { cells: string[]; marks: string[] }>();

function rowText(state: State, row: ProseNode): { cells: string[]; marks: string[] } {
  const known = writtenRows.get(row);
  if (known) return known;
  const cells: string[] = [];
  const marks: string[] = [];
  for (const cell of row.children) {
    cells.push(cellText(state, cell));
    marks.push(DELIMITER[cell.attrs.align as string] ?? "---");
    for (let extra = 1; extra < (cell.attrs.colspan ?? 1); extra += 1) {
      cells.push("");
      marks.push("---");
    }
  }
  const written = { cells, marks };
  writtenRows.set(row, written);
  return written;
}

export const Table = TiptapTable.extend({
  addStorage() {
    return {
      markdown: {
        serialize(state: State, node: ProseNode) {
          state.inTable = true;
          const rows = [...node.children];
          const width = Math.max(
            ...rows.map((row) =>
              [...row.children].reduce((sum, cell) => sum + (cell.attrs.colspan ?? 1), 0),
            ),
          );
          rows.forEach((row, index) => {
            // `write` first: it puts the quote or list indent in front.
            state.write("| ");
            const known = rowText(state, row);
            const cells = [...known.cells];
            const marks = [...known.marks];
            while (cells.length < width) {
              cells.push("");
              marks.push("---");
            }
            state.write(`${cells.join(" | ")} |`);
            state.ensureNewLine();
            if (index === 0) {
              state.write(`| ${marks.join(" | ")} |`);
              state.ensureNewLine();
            }
          });
          state.inTable = false;
          state.closeBlock(node);
        },
        parse: {},
      },
    };
  },
});

/* ─── Reading ─────────────────────────────────────────────────────────────── */

interface InlineState {
  src: string;
  pos: number;
  push: (type: string, tag: string, nesting: number) => { content: string };
}

interface BlockState {
  src: string;
  bMarks: number[];
  tShift: number[];
}

type Rule<S> = (state: S, ...rest: never[]) => boolean;

export interface MarkdownIt {
  utils: { escapeHtml: (text: string) => string };
  renderer: { rules: Record<string, unknown> };
  inline: {
    ruler: { before: (at: string, name: string, rule: Rule<InlineState>) => void };
  };
  block: {
    ruler: {
      before: (at: string, name: string, rule: unknown, options?: { alt: string[] }) => void;
      at: (name: string, rule: unknown, options?: { alt: string[] }) => void;
      __rules__: { name: string; fn: (...args: never[]) => boolean }[];
    };
  };
}

/** Teaches a parser something once: `setup` runs again for every parse. */
export function teach(name: string, lesson: (md: MarkdownIt) => void) {
  const taught = new WeakSet<object>();
  return Object.assign(
    (md: MarkdownIt) => {
      if (taught.has(md)) return;
      taught.add(md);
      lesson(md);
    },
    { lesson: name },
  );
}

/**
 * `<br>` is a break, and `[^1]: …` is a footnote.
 *
 * CommonMark reads a footnote with a one-word text as a link definition, which
 * made the footnote disappear from the page and every `[^1]` a link.
 */
function readLineBreaks(md: MarkdownIt) {
  md.inline.ruler.before("html_inline", "br", ((state: InlineState, silent: boolean) => {
    const match = /^<br\s*\/?>/i.exec(state.src.slice(state.pos, state.pos + 8));
    if (!match) return false;
    if (!silent) state.push("hardbreak", "br", 0);
    state.pos += match[0].length;
    return true;
  }) as Rule<InlineState>);

  const reference = md.block.ruler.__rules__.find((rule) => rule.name === "reference");
  if (!reference) return;
  const original = reference.fn;
  md.block.ruler.at("reference", ((state: BlockState, line: number, ...rest: never[]) => {
    const start = state.bMarks[line]! + state.tShift[line]!;
    if (state.src.startsWith("[^", start)) return false;
    return (original as unknown as (...args: unknown[]) => boolean)(state, line, ...rest);
  }) as unknown);
}
