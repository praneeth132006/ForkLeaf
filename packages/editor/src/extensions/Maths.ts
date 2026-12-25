import { InputRule, Node, mergeAttributes } from "@tiptap/core";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { NodeSelection } from "@tiptap/pm/state";
import type { NodeView } from "@tiptap/pm/view";
import type { Editor } from "@tiptap/core";
import katex from "katex";
import "katex/contrib/mhchem";
import { teach, type MarkdownIt } from "./PlainMarkdown";

/**
 * Formulas, drawn where they are written.
 *
 * `$…$` in a line and `$$` … `$$` on lines of their own, the same two forms the
 * preview reads. They are nodes rather than text for the file's sake as much as
 * for looks: as text, the `\{` in a formula lost its backslash to the parser
 * and its underscores gained one on the way out.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    maths: {
      /** An empty formula to fill in, or one to start from. */
      insertEquation: (tex?: string) => ReturnType;
    };
  }
}

interface InlineState {
  src: string;
  pos: number;
  posMax: number;
  push: (type: string, tag: string, nesting: number) => { content: string; markup: string };
}

interface BlockState {
  src: string;
  line: number;
  bMarks: number[];
  eMarks: number[];
  tShift: number[];
  sCount: number[];
  blkIndent: number;
  getLines: (from: number, to: number, indent: number, keepLast: boolean) => string;
  push: (
    type: string,
    tag: string,
    nesting: number,
  ) => { content: string; map: [number, number]; block: boolean };
}

/**
 * `$x$`, by the preview's rule: no space just inside the dollars and no digit
 * after the closing one, so "$5 and $10" stays money.
 */
function readInline(state: InlineState, silent: boolean): boolean {
  if (state.src[state.pos] !== "$") return false;
  const fence = /^\$+/.exec(state.src.slice(state.pos))![0];
  if (fence.length > 2) return false;

  const start = state.pos + fence.length;
  let end = start;
  for (;;) {
    end = state.src.indexOf("$", end);
    if (end === -1 || end >= state.posMax) return false;
    const run = /^\$+/.exec(state.src.slice(end))![0].length;
    if (run === fence.length) break;
    end += run;
  }
  const inner = state.src.slice(start, end);
  const after = state.src[end + fence.length] ?? "";
  if (!inner.trim()) return false;
  if (fence === "$" && (/^\s|\s$/.test(inner) || /\d/.test(after))) return false;

  if (!silent) {
    const token = state.push("maths_inline", "", 0);
    token.content = inner;
    token.markup = fence;
  }
  state.pos = end + fence.length;
  return true;
}

function readBlock(state: BlockState, first: number, last: number, silent: boolean): boolean {
  const lineAt = (line: number) =>
    state.src.slice(state.bMarks[line]! + state.tShift[line]!, state.eMarks[line]);
  if (state.sCount[first]! - state.blkIndent >= 4 || lineAt(first).trim() !== "$$") return false;

  let end = first + 1;
  while (end < last && lineAt(end).trim() !== "$$") end += 1;
  // Without a closing line it would swallow the rest of the note.
  if (end >= last) return false;
  if (silent) return true;

  const token = state.push("maths_block", "", 0);
  token.block = true;
  token.content = state.getLines(first + 1, end, state.sCount[first]!, false);
  token.map = [first, end + 1];
  state.line = end + 1;
  return true;
}

function readMaths(md: MarkdownIt) {
  md.inline.ruler.before("escape", "maths_inline", readInline as never);
  md.block.ruler.before("fence", "maths_block", readBlock, {
    alt: ["paragraph", "reference", "blockquote", "list"],
  });
  const attribute = md.utils.escapeHtml;
  md.renderer.rules.maths_inline = (tokens: { content: string; markup: string }[], at: number) =>
    `<span data-maths="inline" data-fence="${tokens[at]!.markup}" data-tex="${attribute(tokens[at]!.content)}"></span>`;
  md.renderer.rules.maths_block = (tokens: { content: string }[], at: number) =>
    `<div data-maths="block" data-tex="${attribute(tokens[at]!.content)}"></div>`;
}

/** Draws a formula, and turns into its TeX while that is being changed. */
class MathsView implements NodeView {
  readonly dom: HTMLElement;
  private field: HTMLTextAreaElement | null = null;
  private readonly drawing: HTMLElement;

  constructor(
    private node: ProseNode,
    private readonly editor: Editor,
    private readonly position: () => number | undefined,
    private readonly block: boolean,
  ) {
    this.dom = document.createElement(block ? "div" : "span");
    this.dom.className = `fl-maths ${block ? "fl-maths-block" : "fl-maths-inline"}`;
    this.dom.contentEditable = "false";
    this.drawing = document.createElement(block ? "div" : "span");
    this.dom.append(this.drawing);
    this.dom.addEventListener("click", () => this.edit());
    this.draw(this.tex);
    // A formula just inserted has nothing to draw: go straight to writing it.
    if (!this.tex && editor.isEditable && editor.view?.hasFocus())
      queueMicrotask(() => this.edit());
  }

  private get tex(): string {
    return (this.node.attrs.tex as string) ?? "";
  }

  private draw(tex: string) {
    this.dom.setAttribute("aria-label", tex ? `Formula: ${tex}` : "Empty formula");
    this.dom.title = this.editor.isEditable ? "Click to edit the formula" : "";
    if (!tex.trim()) {
      this.drawing.textContent = "Empty formula";
      return;
    }
    try {
      katex.render(tex, this.drawing, {
        displayMode: this.block || this.node.attrs.fence === "$$",
        throwOnError: false,
      });
    } catch {
      this.drawing.textContent = tex;
    }
  }

  edit() {
    if (this.field || !this.editor.isEditable) return;
    const field = document.createElement("textarea");
    field.value = this.tex;
    field.rows = this.block ? Math.max(2, this.tex.split("\n").length) : 1;
    field.className = "fl-maths-field";
    field.spellcheck = false;
    field.setAttribute("aria-label", "Formula, in TeX");
    field.placeholder = "E = mc^2";
    field.addEventListener("input", () => this.draw(field.value));
    field.addEventListener("blur", () => this.finish(true, false));
    field.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        this.finish(false, true);
      } else if (event.key === "Enter" && (!this.block || event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        this.finish(true, true);
      }
    });
    this.field = field;
    this.dom.append(field);
    field.focus();
    field.select();
  }

  private finish(keep: boolean, refocus: boolean) {
    const field = this.field;
    if (!field) return;
    this.field = null;
    const tex = keep ? field.value.trim() : this.tex;
    field.remove();

    const at = this.position();
    if (at !== undefined) {
      const { tr } = this.editor.state;
      const after = at + this.node.nodeSize;
      if (!tex) tr.delete(at, after);
      else if (tex !== this.tex) tr.setNodeMarkup(at, undefined, { ...this.node.attrs, tex });
      if (tr.docChanged) this.editor.view.dispatch(tr);
      if (refocus) this.editor.commands.focus(tex ? after : at);
    }
    this.draw(tex);
  }

  update(node: ProseNode): boolean {
    if (node.type !== this.node.type) return false;
    this.node = node;
    if (!this.field) this.draw(this.tex);
    return true;
  }

  selectNode() {
    this.dom.classList.add("ProseMirror-selectednode");
  }

  deselectNode() {
    this.dom.classList.remove("ProseMirror-selectednode");
  }

  stopEvent(event: Event): boolean {
    return event.target === this.field;
  }

  ignoreMutation(): boolean {
    return true;
  }
}

const tex = {
  default: "",
  parseHTML: (element: HTMLElement) => element.getAttribute("data-tex") ?? "",
  renderHTML: (attributes: Record<string, unknown>) => ({ "data-tex": attributes.tex }),
};

/** Enter on a selected formula edits it. */
function editOnEnter(this: { editor: Editor; name: string }): boolean {
  const { selection } = this.editor.state;
  if (!(selection instanceof NodeSelection) || selection.node.type.name !== this.name) return false;
  const dom = this.editor.view.nodeDOM(selection.from);
  if (!(dom instanceof HTMLElement)) return false;
  dom.click();
  return true;
}

export const MathsInline = Node.create({
  name: "mathsInline",
  group: "inline",
  inline: true,
  atom: true,

  addAttributes() {
    return {
      tex,
      fence: {
        default: "$",
        parseHTML: (element) => element.getAttribute("data-fence") ?? "$",
        renderHTML: (attributes) => ({ "data-fence": attributes.fence }),
      },
    };
  },
  parseHTML: () => [{ tag: 'span[data-maths="inline"]' }],
  renderHTML: ({ HTMLAttributes }) => [
    "span",
    mergeAttributes(HTMLAttributes, { "data-maths": "inline" }),
  ],
  renderText: ({ node }) => `${node.attrs.fence}${node.attrs.tex}${node.attrs.fence}`,
  addNodeView() {
    return ({ node, editor, getPos }) =>
      new MathsView(node, editor, getPos as () => number | undefined, false);
  },
  addKeyboardShortcuts() {
    return { Enter: () => editOnEnter.call(this) };
  },

  /**
   * `$x^2$` becomes a formula once the character after it is typed.
   *
   * Waiting for that character is what tells `$x$` from the first half of
   * "$5-$10".
   */
  addInputRules() {
    return [
      new InputRule({
        find: /(?:^|[^\\$\p{L}\p{N}])(\$([^\s$](?:[^$\n]*[^\s$\\])?)\$)([\s.,;:!?)])$/u,
        handler: ({ state, range, match }) => {
          const [, whole, formula, after] = match;
          const start = range.from + match[0].indexOf(whole!);
          state.tr
            .replaceWith(start, range.to, this.type.create({ tex: formula }))
            .insertText(after!, start + 1);
        },
      }),
    ];
  },
  addStorage() {
    return {
      markdown: {
        serialize(state: { write: (text: string) => void }, node: ProseNode) {
          state.write(`${node.attrs.fence}${node.attrs.tex}${node.attrs.fence}`);
        },
        parse: { setup: teach("maths", readMaths) },
      },
    };
  },
});

export const MathsBlock = Node.create({
  name: "mathsBlock",
  group: "block",
  atom: true,

  addAttributes: () => ({ tex }),
  parseHTML: () => [{ tag: 'div[data-maths="block"]' }],
  renderHTML: ({ HTMLAttributes }) => [
    "div",
    mergeAttributes(HTMLAttributes, { "data-maths": "block" }),
  ],
  renderText: ({ node }) => `$$\n${node.attrs.tex}\n$$`,
  addNodeView() {
    return ({ node, editor, getPos }) =>
      new MathsView(node, editor, getPos as () => number | undefined, true);
  },
  addKeyboardShortcuts() {
    return { Enter: () => editOnEnter.call(this) };
  },
  addCommands() {
    return {
      insertEquation:
        (tex = "") =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { tex } }),
    };
  },
  addStorage() {
    return {
      markdown: {
        serialize(
          state: {
            write: (text?: string) => void;
            text: (text: string, escape: boolean) => void;
            ensureNewLine: () => void;
            closeBlock: (node: ProseNode) => void;
          },
          node: ProseNode,
        ) {
          state.write("$$\n");
          if (node.attrs.tex) state.text(node.attrs.tex, false);
          state.ensureNewLine();
          state.write("$$");
          state.closeBlock(node);
        },
        parse: {},
      },
    };
  },
});
