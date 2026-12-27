import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { DOMParser as SchemaParser, Fragment, Slice, type Node } from "@tiptap/pm/model";
import { canonicalLanguage, detectLanguage } from "../languages";
import type { NoteFrontmatter } from "@forkleaf/types";
import { pastedProperties } from "../paste-properties";
import {
  codeText,
  evenSpacing,
  isLinesOfText,
  isLoneStatement,
  isStructuredDocument,
  looksLikeCode,
  tablesInText,
  type TextBlock,
} from "../paste";

/**
 * Pasting things that are not prose.
 *
 * The clipboard is the only content this editor does not shape itself, and
 * what arrives on it is routinely the wrong shape for a note. Two cases came
 * up over and over:
 *
 * A script, or a run of shell commands, pasted as writing — every line its own
 * paragraph, a paragraph's margin between each, no monospace and no
 * highlighting. Selecting the lot afterwards and pressing the code button made
 * it worse: twenty paragraphs became twenty separate code blocks, each one
 * line long.
 *
 * And notes apps, chat clients and code panes that write one `<p>` per *line*.
 * ProseMirror believes the HTML it is given, which is right in general and
 * wrong here: the note ends up as a column of one-line paragraphs, spaced as
 * if every line were a new thought, and closing the gaps by hand runs a second
 * line into the end of the one above it.
 *
 * So: a paste that looks like code becomes one code block, tagged with the
 * language it appears to be in. A paste whose HTML says nothing the plain text
 * does not goes through the markdown parser instead, where a newline is a line
 * break and a bare address becomes a link. Everything else — real headings,
 * lists, tables, images, prose — is left to ProseMirror, which handles it
 * well.
 *
 * The decisions live in `../paste`; this is only the wiring.
 */
export const SmartPaste = Extension.create<{
  /** Who takes the properties of a whole note pasted in, if anybody does. */
  onProperties: () => ((found: NoteFrontmatter) => void) | undefined;
}>({
  name: "smartPaste",

  addOptions() {
    return { onProperties: () => undefined };
  },

  // Ahead of the code block's own handler, which takes VS Code's word for the
  // language — "typescriptreact", or "plaintext" for an unsaved file.
  priority: 1000,

  addProseMirrorPlugins() {
    const { onProperties } = this.options;
    return [
      new Plugin({
        key: new PluginKey("smartPaste"),
        props: {
          handlePaste: (view, event) => {
            const clipboard = (event as ClipboardEvent).clipboardData;
            if (!clipboard) return false;

            // A screenshot is somebody else's job, and it is already done by
            // the time this runs.
            if (clipboard.files?.length) return false;

            const raw = clipboard.getData("text/plain") ?? "";

            // Inside a code block a paste is text and only text. Reshaping it
            // there would be destructive — but a block nobody has named the
            // language of can learn it from what has just been put in it.
            if (view.state.selection.$from.parent.type.spec.code) {
              return pasteIntoCode(view, raw);
            }

            const take = onProperties();
            const above = view.state.doc.textBetween(0, view.state.selection.from, "\n");
            const pasted = take ? pastedProperties(raw, headed(view, above)) : null;
            if (take && pasted) {
              event.preventDefault();
              take(pasted.found);
              return pasted.body.trim() ? insertAsMarkdown(view, pasted.body) : true;
            }

            const text = evenSpacing(raw);
            if (text === "") return false;

            const code = codeText(raw);
            const copiedFrom = editorLanguage(clipboard.getData("vscode-editor-data"));
            if (copiedFrom) {
              event.preventDefault();
              return insertCodeBlock(view, code, copiedFrom);
            }

            const html = clipboard.getData("text/html") ?? "";

            // A list or an article copied off a page: its HTML is the truth,
            // and its plain text — bullets turned into indented lines — is
            // exactly what code looks like.
            if (html !== "" && isStructuredDocument(html, parseHtml)) return false;

            // The same table with only its text to go by.
            const blocks = /<pre[\s>]/i.test(html) ? null : tablesInText(raw);
            if (blocks) {
              event.preventDefault();
              return insertBlocks(view, blocks);
            }

            const { $from, empty } = view.state.selection;
            const ownLine =
              empty && $from.parent.type.name === "paragraph" && $from.parent.content.size === 0;

            if (looksLikeCode(text) || (ownLine && isLoneStatement(text))) {
              event.preventDefault();
              return insertCodeBlock(view, code, declaredLanguage(html) || detectLanguage(code));
            }

            if (html !== "" && isLinesOfText(html, parseHtml)) {
              event.preventDefault();
              return insertAsMarkdown(view, text);
            }

            return false;
          },

          transformPastedHTML: (html) => withRealHeadings(withoutColumnWidths(html)),

          // Code that arrives as part of something larger — an article, a chat
          // reply, markdown with a bare ``` fence — in a block with no label.
          transformPasted: (slice) =>
            new Slice(nameCodeBlocks(slice.content), slice.openStart, slice.openEnd),
        },
      }),
    ];
  },
});

/** What is above the caret, with the `#` a title has in the file. */
const headed = (view: EditorView, above: string) =>
  view.state.doc.firstChild?.type.name === "heading" ? `# ${above.trimStart()}` : above;

/** The clipboard's HTML, read as a document rather than as a string. */
function parseHtml(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

/**
 * A pasted table without the column widths of the page it came from.
 *
 * Those are measured for a chat reply or a spreadsheet, so the table arrived
 * squeezed into a strip of the note. Markdown has nowhere to keep them, and
 * the same table was full width as soon as the note was opened again.
 */
function withoutColumnWidths(html: string): string {
  if (!/<table/i.test(html) || !/colwidth|<col[\s>]/i.test(html)) return html;
  const doc = parseHtml(html);
  doc.querySelectorAll("colgroup, col").forEach((column) => column.remove());
  doc.querySelectorAll("[colwidth]").forEach((cell) => cell.removeAttribute("colwidth"));
  return doc.body.innerHTML;
}

/** Headings a page made out of a `<div>`, as the headings they are. */
function withRealHeadings(html: string): string {
  if (!/role=["']?heading/i.test(html)) return html;
  const doc = parseHtml(html);
  doc.querySelectorAll("[role='heading']").forEach((made) => {
    if (/^H[1-6]$/.test(made.tagName) || made.closest("h1,h2,h3,h4,h5,h6")) return;
    const level = Math.min(6, Math.max(1, Number(made.getAttribute("aria-level")) || 2));
    const heading = doc.createElement(`h${level}`);
    heading.append(...made.childNodes);
    made.replaceWith(heading);
  });
  return doc.body.innerHTML;
}

/** The language the source says it is, when it marked the code up as such. */
function declaredLanguage(html: string): string {
  if (!html.includes("language-")) return "";
  const blocks = parseHtml(html).querySelectorAll("pre code[class*='language-']");
  if (blocks.length !== 1) return "";
  return canonicalLanguage(/language-([\w+#-]+)/.exec(blocks[0]!.className)?.[1] ?? "");
}

/** The language of a copy made in VS Code, or "" when it does not know either. */
function editorLanguage(data: string): string {
  if (!data) return "";
  try {
    const mode = (JSON.parse(data) as { mode?: unknown } | null)?.mode;
    return typeof mode === "string" && mode !== "plaintext" ? canonicalLanguage(mode) : "";
  } catch {
    return "";
  }
}

/**
 * A paste into a code block with no language set.
 *
 * `null` is a block nobody has labelled. An empty string is one somebody set
 * to "Plain text" in the picker, and that choice stands.
 */
function pasteIntoCode(view: EditorView, raw: string): boolean {
  const { state } = view;
  const { $from, $to } = state.selection;
  const block = $from.parent;
  if (block.type.name !== "codeBlock" || block.attrs.language !== null) return false;
  if (!$from.sameParent($to) || raw === "") return false;

  const text = raw.replace(/\r\n?/g, "\n");
  const whole =
    block.textContent.slice(0, $from.parentOffset) +
    text +
    block.textContent.slice($to.parentOffset);
  const language = detectLanguage(whole);
  if (!language) return false;

  const tr = state.tr.insertText(text).setNodeMarkup($from.before(), undefined, {
    ...block.attrs,
    language,
  });
  view.dispatch(tr.setMeta("paste", true).scrollIntoView());
  return true;
}

function nameCodeBlocks(content: Fragment): Fragment {
  const nodes: Node[] = [];
  content.forEach((node) => {
    if (node.type.name === "codeBlock" && node.attrs.language === null) {
      const language = detectLanguage(node.textContent);
      nodes.push(
        language ? node.type.create({ ...node.attrs, language }, node.content, node.marks) : node,
      );
    } else {
      nodes.push(node.isLeaf ? node : node.copy(nameCodeBlocks(node.content)));
    }
  });
  return Fragment.fromArray(nodes);
}

/** One code block holding the whole paste, however many lines it runs to. */
function insertCodeBlock(view: EditorView, text: string, language: string): boolean {
  const type = view.state.schema.nodes.codeBlock;
  if (!type) return false;

  const node = type.create(language ? { language } : null, view.state.schema.text(text));
  const tr = view.state.tr.replaceSelectionWith(node);

  /**
   * Somewhere to carry on writing.
   *
   * A code block that ends the document is a wall: there is no block after it
   * to put the caret in, so the note is finished whether or not its author
   * was. A paste should never be able to do that.
   */
  const end = tr.selection.$to;
  if (end.pos >= tr.doc.content.size - 1) {
    const paragraph = view.state.schema.nodes.paragraph?.create();
    if (paragraph) tr.insert(tr.doc.content.size, paragraph);
  }

  view.dispatch(tr.scrollIntoView());
  return true;
}

/**
 * Tables found in plain text, and the lines around them.
 *
 * Built from text nodes rather than written out as markdown, since a cell
 * reading `<script>` has to stay those characters.
 */
function insertBlocks(view: EditorView, blocks: TextBlock[]): boolean {
  const body = document.implementation.createHTMLDocument("").body;
  const add = (parent: Element, tag: string) =>
    parent.appendChild(body.ownerDocument.createElement(tag));
  const write = (parent: Element, lines: string[]) =>
    lines.forEach((line, index) => {
      if (index > 0) add(parent, "br");
      parent.append(line);
    });

  for (const block of blocks) {
    if ("lines" in block) {
      write(add(body, "p"), block.lines);
      continue;
    }
    const table = add(add(body, "table"), "tbody");
    block.table.forEach((cells, index) => {
      const row = add(table, "tr");
      for (const cell of cells) write(add(row, index === 0 ? "th" : "td"), cell.split("\n"));
    });
  }

  const slice = SchemaParser.fromSchema(view.state.schema).parseSlice(body);
  view.dispatch(view.state.tr.replaceSelection(slice).scrollIntoView());
  return true;
}

/**
 * The plain text, read as markdown.
 *
 * Exactly the path a text-only paste already takes — `clipboardTextParser` is
 * the markdown extension's own hook — so a paste that carries useless HTML
 * lands identically to the same paste without it, rather than in some third
 * shape invented here.
 */
function insertAsMarkdown(view: EditorView, text: string): boolean {
  const slice = view.someProp("clipboardTextParser", (parser) =>
    parser(text, view.state.selection.$from, false, view),
  );
  if (!slice) return false;

  view.dispatch(view.state.tr.replaceSelection(slice).scrollIntoView());
  return true;
}
