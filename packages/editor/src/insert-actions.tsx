"use client";

import React from "react";
import { closedShapes } from "./closed-shapes";
import type { Editor } from "@tiptap/core";
import type { InsertAction } from "./EditorToolbar";
import type { SourceEditorHandle } from "./SourceEditor";
import { isYoutubeUrl } from "@forkleaf/markdown-engine";
import { detectLanguage } from "./languages";
import { isolateCurrentLine } from "./isolate-line";

/** Matches any ATX heading marker, so switching levels replaces rather than stacks. */
const HEADING_PATTERN = /^#{1,6} /;

/**
 * The single definition of "what you can insert into a note".
 *
 * Each entry knows how to apply itself to a ProseMirror document *and* to a
 * markdown string, which is what lets the toolbar, the `/` menu in rich text
 * and the `/` menu in Source all offer exactly the same list.
 */
export interface InsertDefinition extends InsertAction {
  rich: (editor: Editor) => void;
  /** Markdown to splice in, and where to leave the caret inside it. */
  markdown: { text: string; cursor?: number };
  /**
   * How this applies to raw markdown *with a selection*.
   *
   * The `markdown` field above describes the text to type when there is
   * nothing selected, which is the right answer for the `/` menu. It is the
   * wrong answer for a toolbar button: pressing Bold with a word highlighted
   * has to embolden that word, not paste `****` over it. Definitions that can
   * act on a selection say so here.
   */
  source?: (handle: SourceEditorHandle) => void;
  /** Extra words that should match this action when searching. */
  keywords?: string[];
  /**
   * True when this changes the text at the cursor rather than the block it is
   * in — bold, a link, an image.
   *
   * It matters because Enter here inserts a hard break, so one paragraph is
   * usually several visible lines. A block command has to be given just the
   * line the writer pointed at, or `/h1` on the last line turns the four above
   * it into the same heading. An inline command must be given no such
   * treatment, or asking for bold would split the paragraph in three.
   */
  inline?: boolean;
  /**
   * Which surfaces can offer this.
   *
   * A few Markdown constructs are supported by the renderer (remark-gfm) but
   * have no Tiptap node — footnotes are the clearest case. Offering those in
   * rich text would insert something the block editor cannot represent, so the
   * menus filter by view instead of showing an item that half-works.
   */
  availableIn?: "both" | "rich" | "source";
}

/**
 * Turns the selection into code — all of it, as one block.
 *
 * Tiptap's `toggleCodeBlock` works a block at a time, so a script pasted as
 * twenty one-line paragraphs and then selected in full became twenty code
 * blocks, each with its own header, its own language picker and one line of
 * code in it. That is the opposite of what "make this code" means, and
 * unpicking it by hand is worse than having pasted the thing again.
 *
 * So a selection that spans more than one block is collapsed into a single
 * block whose text is those blocks joined by newlines — which is what they
 * looked like on the clipboard before the editor got hold of them. A selection
 * inside one block is left to Tiptap, which already does the right thing, and
 * so is a code block being turned back into prose.
 */
function makeCodeBlock(editor: Editor): void {
  const { state } = editor;
  const { from, to, empty } = state.selection;

  if (empty || editor.isActive("codeBlock")) {
    editor.chain().focus().toggleCodeBlock().run();
    return;
  }

  // The text of every block the selection touches, one per line. `blockSeparator`
  // is what keeps the lines apart; without it ProseMirror runs them together
  // exactly as the multi-block paste did.
  const text = state.doc.textBetween(from, to, "\n", "\n");
  if (!text.includes("\n")) {
    editor.chain().focus().toggleCodeBlock().run();
    return;
  }

  editor
    .chain()
    .focus()
    .insertContentAt(
      { from, to },
      {
        type: "codeBlock",
        ...(detectLanguage(text) ? { attrs: { language: detectLanguage(text) } } : {}),
        content: [{ type: "text", text }],
      },
    )
    .run();
}

/**
 * What the surrounding app can do that a markdown command cannot.
 *
 * Picking an image is the clear case: the editor has no idea whether there is
 * a repository to upload to, so it asks. When nothing is supplied the actions
 * fall back to asking for a URL, which is what they always did.
 */
export interface ActionContext {
  /** Opens the app's image picker. */
  requestImage?: () => void;
  /** Opens the app's link editor. */
  requestLink?: () => void;
  /** The app's tools, offered in the `/` menu beside the built-in blocks. */
  extras?: readonly InsertAction[];
  /** Told which app tool was chosen from the `/` menu. */
  runExtra?: (id: string) => void;
}

/** Prompts for an image URL, rejecting anything that is not http(s). */
function promptImageUrl(): string | null {
  const url = window.prompt("Image URL");
  if (!url) return null;

  // A javascript: or data: URL here would be a stored-XSS vector in every
  // renderer that later displays the note.
  if (!/^https?:\/\//i.test(url)) {
    window.alert("Please use an http:// or https:// image URL.");
    return null;
  }
  return url;
}

/** Prompts for a YouTube URL, rejecting anything that is not a video. */
function promptYoutubeUrl(): string | null {
  const url = window.prompt("YouTube video URL");
  if (!url) return null;

  if (!isYoutubeUrl(url.trim())) {
    window.alert("That does not look like a YouTube video link.");
    return null;
  }
  return url.trim();
}

const MERMAID_STARTER = "flowchart TD\n  A[Start] --> B[Finish]";

export const INSERT_DEFINITIONS: InsertDefinition[] = [
  {
    id: "diagram",
    keywords: [
      "mermaid",
      "flowchart",
      "chart",
      "graph",
      "sequence",
      "erd",
      "gantt",
      "mindmap",
      "uml",
    ],
    label: "Diagram",
    hint: "Flowchart, sequence, ERD, Gantt and more",
    primary: true,
    icon: <Glyph d="M3 3h4v4H3zM9 9h4v4H9zM5 7v2h4M11 3h2M11 5h2" />,
    rich: (editor) => editor.chain().focus().insertMermaidBlock().run(),
    markdown: { text: `\`\`\`mermaid\n${MERMAID_STARTER}\n\`\`\`\n`, cursor: 11 },
  },
  {
    id: "flashcard",
    keywords: [
      "card",
      "cards",
      "anki",
      "spaced",
      "repetition",
      "memorise",
      "revise",
      "study",
      "quiz",
    ],
    label: "Flashcard",
    hint: "A question and its answer, as a card in the note",
    icon: <Glyph d="M2.5 5h8.5v8.5H2.5zM5 2.5h8.5V11" />,
    rich: (editor) => editor.chain().focus().insertFlashcard().run(),
    markdown: { text: "Question :: Answer\n" },
  },
  {
    id: "canvas",
    keywords: ["board", "whiteboard", "mind", "map", "spatial", "brainstorm", "obsidian"],
    label: "Canvas",
    hint: "A board of cards and arrows, right here in the note",
    icon: <Glyph d="M2 2.5h5v4H2zM9 9.5h5v4H9zM7 4.5h4.5v5" />,
    rich: (editor) => editor.chain().focus().insertCanvas().run(),
    markdown: { text: '```canvas\n{\n\t"nodes": [],\n\t"edges": []\n}\n```\n' },
  },
  {
    id: "reading",
    keywords: ["highlights", "readwise", "reread", "quotes", "pdf", "spaced", "review", "saved"],
    label: "Spaced reading",
    hint: "Today's highlights from PDFs and saved pages, to reread",
    icon: <Glyph d="M2.5 3.5h5v9h-5zM8.5 3.5h5v9h-5z" />,
    rich: (editor) => editor.chain().focus().insertReading().run(),
    markdown: { text: "```reading\n```\n" },
  },
  {
    id: "live-code",
    keywords: [
      "code",
      "embed",
      "repository",
      "github",
      "function",
      "snippet",
      "source",
      "sync",
      "outdated",
      "docs",
    ],
    label: "Live code from a repository",
    hint: "A function from GitHub that tells you when it changes",
    icon: <Glyph d="M5.5 4.5 2.5 8l3 3.5M10.5 4.5l3 3.5-3 3.5M9 3l-2 10" />,
    rich: (editor) => editor.chain().focus().insertLiveCode().run(),
    markdown: { text: "```live-code\npath: \nsymbol: \n```\n", cursor: 19 },
  },
  {
    id: "course",
    keywords: ["lessons", "curriculum", "syllabus", "learn", "study", "quiz", "progress", "folder"],
    label: "Course from a folder",
    hint: "A folder's notes as ordered lessons, with progress and a quiz",
    icon: <Glyph d="M2.5 3.5h11v9h-11zM5 6.5h6M5 9h4" />,
    rich: (editor) => editor.chain().focus().insertCourse().run(),
    markdown: { text: "```course\nfolder: \n```\n", cursor: 18 },
  },
  {
    id: "deck",
    keywords: [
      "cards",
      "share",
      "fork",
      "flashcards",
      "github",
      "copy",
      "anki",
      "public",
      "update",
    ],
    label: "Flashcards: shared deck",
    hint: "Share this note's cards as a public deck, or copy one someone shared",
    icon: <Glyph d="M2.5 5h8.5v8.5H2.5zM5 2.5h8.5V11M10 1.5l2.5 2.5L10 6.5" />,
    rich: (editor) => editor.chain().focus().insertDeck().run(),
    markdown: { text: "```deck\n```\n" },
  },
  {
    id: "hands-free",
    keywords: [
      "cards",
      "voice",
      "listen",
      "audio",
      "speak",
      "aloud",
      "walking",
      "flashcards",
      "review",
    ],
    label: "Flashcards: review by voice",
    hint: "This note's cards read aloud and answered by voice",
    icon: (
      <Glyph d="M8 2.25a2 2 0 0 1 2 2v3.5a2 2 0 0 1-4 0v-3.5a2 2 0 0 1 2-2zM4.25 7.5a3.75 3.75 0 0 0 7.5 0M8 11.25v2.5" />
    ),
    rich: (editor) => editor.chain().focus().insertHandsFree().run(),
    markdown: { text: "```hands-free\n```\n" },
  },
  {
    id: "decision",
    keywords: ["decide", "choice", "options", "pros", "cons", "compare", "tradeoff", "adr"],
    label: "Decision",
    hint: "Options with weighed pros and cons, and the choice with its history",
    icon: <Glyph d="M8 2.5v4M8 6.5 4 10.5M8 6.5l4 4M2.5 11h3v2.5h-3zM10.5 11h3v2.5h-3z" />,
    rich: (editor) => editor.chain().focus().insertDecision().run(),
    markdown: { text: "```decision\nquestion: \noption: Option A\noption: Option B\n```\n" },
  },
  {
    id: "h1",
    keywords: ["title", "big", "heading"],
    label: "Heading 1",
    hint: "Large section heading",
    icon: <TextGlyph>H1</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleHeading({ level: 1 }).run(),
    markdown: { text: "# " },
    source: (handle) => handle.toggleLinePrefix("# ", HEADING_PATTERN),
  },
  {
    id: "h2",
    keywords: ["subtitle", "heading"],
    label: "Heading 2",
    hint: "Medium section heading",
    icon: <TextGlyph>H2</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    markdown: { text: "## " },
    source: (handle) => handle.toggleLinePrefix("## ", HEADING_PATTERN),
  },
  {
    id: "h3",
    keywords: ["heading"],
    label: "Heading 3",
    hint: "Small section heading",
    icon: <TextGlyph>H3</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    markdown: { text: "### " },
    source: (handle) => handle.toggleLinePrefix("### ", HEADING_PATTERN),
  },
  {
    id: "paragraph",
    keywords: ["text", "body", "normal"],
    label: "Text",
    hint: "Plain paragraph",
    icon: <TextGlyph>¶</TextGlyph>,
    rich: (editor) => editor.chain().focus().setParagraph().run(),
    markdown: { text: "\n" },
    // "Text" in raw markdown means taking the block marker off again.
    source: (handle) => handle.toggleLinePrefix("", /^(#{1,6} |> |- \[[ xX]\] |[-*+] |\d+\. )/),
  },
  {
    id: "bullet",
    keywords: ["ul", "unordered", "list"],
    label: "Bulleted list",
    hint: "A simple bulleted list",
    icon: <Glyph d="M4 4h.01M4 8h.01M4 12h.01M7 4h6M7 8h6M7 12h6" />,
    rich: (editor) => editor.chain().focus().toggleBulletList().run(),
    markdown: { text: "- " },
    source: (handle) => handle.toggleLinePrefix("- ", /^([-*+] |\d+\. )/),
  },
  {
    id: "ordered",
    keywords: ["ol", "number", "list"],
    label: "Numbered list",
    hint: "A list with numbers",
    icon: <TextGlyph>1.</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleOrderedList().run(),
    markdown: { text: "1. " },
    source: (handle) => handle.toggleLinePrefix("1. ", /^([-*+] |\d+\. )/),
  },
  {
    id: "task",
    keywords: ["todo", "to-do", "checkbox", "checklist", "tick"],
    label: "To-do list",
    hint: "Track tasks with checkboxes",
    icon: <Glyph d="M2.5 4.5h4v4h-4zM3.5 6.5l1 1 2-2.5M9 6.5h5M2.5 11.5h4M9 11.5h5" />,
    rich: (editor) => editor.chain().focus().toggleTaskList().run(),
    markdown: { text: "- [ ] " },
    source: (handle) => handle.toggleLinePrefix("- [ ] ", /^(- \[[ xX]\] |[-*+] |\d+\. )/),
  },
  {
    id: "code",
    keywords: ["snippet", "pre", "monospace", "fence"],
    label: "Code block",
    hint: "Syntax-highlighted code",
    icon: <TextGlyph>{"</>"}</TextGlyph>,
    rich: (editor) => makeCodeBlock(editor),
    source: (handle) => {
      const chosen = handle.selection();
      handle.insertAtCursor(`\`\`\`\n${chosen}\n\`\`\`\n`, chosen ? undefined : 4);
    },
    markdown: { text: "```\n\n```\n", cursor: 4 },
  },
  {
    id: "quote",
    keywords: ["blockquote", "citation"],
    label: "Quote",
    hint: "Set text apart as a quotation",
    icon: <TextGlyph>❝</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleBlockquote().run(),
    markdown: { text: "> " },
    source: (handle) => handle.toggleLinePrefix("> "),
  },
  {
    id: "table",
    keywords: ["grid", "rows", "columns"],
    label: "Table",
    hint: "A three-column table with a header row",
    icon: <Glyph d="M2.5 3.5h11v9h-11zM2.5 6.5h11M6 6.5v6M10 6.5v6" />,
    rich: (editor) =>
      editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
    markdown: {
      text: "| Column | Column | Column |\n| --- | --- | --- |\n|  |  |  |\n|  |  |  |\n",
    },
  },
  {
    id: "equation",
    keywords: ["math", "maths", "formula", "latex", "tex", "katex", "physics", "chemistry"],
    label: "Equation",
    hint: "A formula in TeX, drawn in the note",
    icon: <TextGlyph>√x</TextGlyph>,
    rich: (editor) => editor.chain().focus().insertEquation().run(),
    markdown: { text: "$$\n\n$$\n", cursor: 3 },
  },
  {
    id: "chemistry",
    keywords: ["chemical", "formula", "reaction", "molecule", "ion", "mhchem", "science"],
    label: "Chemical formula",
    hint: "A reaction such as 2H2 + O2 -> 2H2O, drawn in the note",
    icon: <TextGlyph>H₂</TextGlyph>,
    rich: (editor) => editor.chain().focus().insertEquation("\\ce{2H2 + O2 -> 2H2O}").run(),
    markdown: { text: "$$\n\\ce{2H2 + O2 -> 2H2O}\n$$\n", cursor: 7 },
  },
  {
    id: "divider",
    keywords: ["hr", "separator", "line", "rule"],
    label: "Divider",
    hint: "A horizontal rule",
    icon: <Glyph d="M2.5 8h11" />,
    rich: (editor) => editor.chain().focus().setHorizontalRule().run(),
    markdown: { text: "\n---\n\n" },
  },
  {
    id: "link",
    inline: true,
    keywords: ["url", "href", "anchor"],
    label: "Link",
    hint: "Link out to a URL",
    icon: (
      <Glyph d="M6.5 9.5 9.5 6.5M6 4.5 7.5 3a2.8 2.8 0 0 1 4 4l-1.5 1.5M10 11.5 8.5 13a2.8 2.8 0 0 1-4-4L6 7.5" />
    ),
    rich: (editor) => {
      const url = window.prompt("Link URL");
      if (url && /^(https?:\/\/|mailto:)/i.test(url)) {
        editor.chain().focus().setLink({ href: url }).run();
      } else if (url) {
        window.alert("Please use an http://, https:// or mailto: link.");
      }
    },
    markdown: { text: "[](https://)", cursor: 1 },
  },
  {
    id: "image",
    inline: true,
    keywords: ["picture", "photo", "img"],
    label: "Image",
    hint: "Embed an image by URL",
    icon: <Glyph d="M2.5 3.5h11v9h-11zM2.5 10l3-3 3 3 2-2 2.5 2.5M10 6h.01" />,
    rich: (editor) => {
      const url = promptImageUrl();
      if (url) editor.chain().focus().setImage({ src: url }).run();
    },
    markdown: { text: "![](https://)", cursor: 2 },
  },
  {
    id: "youtube",
    keywords: ["video", "youtube", "embed", "watch", "clip"],
    label: "YouTube video",
    hint: "Embed a video — saved as a plain link",
    icon: <Glyph d="M1.5 4.5h13v7h-13zM6.5 6.5l3.5 1.5-3.5 1.5z" />,
    rich: (editor) => {
      const url = promptYoutubeUrl();
      if (url) editor.chain().focus().insertYoutubeEmbed(url).run();
    },
    // On its own line, which is what makes it an embed rather than a link.
    markdown: { text: "https://www.youtube.com/watch?v=", cursor: 32 },
  },
  {
    id: "h4",
    keywords: ["heading"],
    label: "Heading 4",
    hint: "Fourth-level heading",
    icon: <TextGlyph>H4</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleHeading({ level: 4 }).run(),
    markdown: { text: "#### " },
    source: (handle) => handle.toggleLinePrefix("#### ", HEADING_PATTERN),
  },
  {
    id: "h5",
    keywords: ["heading"],
    label: "Heading 5",
    hint: "Fifth-level heading",
    icon: <TextGlyph>H5</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleHeading({ level: 5 }).run(),
    markdown: { text: "##### " },
    source: (handle) => handle.toggleLinePrefix("##### ", HEADING_PATTERN),
  },
  {
    id: "h6",
    keywords: ["heading"],
    label: "Heading 6",
    hint: "Sixth-level heading",
    icon: <TextGlyph>H6</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleHeading({ level: 6 }).run(),
    markdown: { text: "###### " },
    source: (handle) => handle.toggleLinePrefix("###### ", HEADING_PATTERN),
  },
  {
    id: "bold",
    inline: true,
    keywords: ["strong", "b"],
    label: "Bold",
    hint: "Bold the selection, or start bold text",
    icon: <TextGlyph>B</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleBold().run(),
    markdown: { text: "****", cursor: 2 },
    source: (handle) => handle.wrapSelection("**"),
  },
  {
    id: "italic",
    inline: true,
    keywords: ["emphasis", "em", "i"],
    label: "Italic",
    hint: "Italicise the selection, or start italic text",
    icon: <TextGlyph>I</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleItalic().run(),
    markdown: { text: "__", cursor: 1 },
    source: (handle) => handle.wrapSelection("_"),
  },
  {
    id: "underline",
    inline: true,
    keywords: ["u"],
    label: "Underline",
    hint: "Underline the selection, or take the underline off",
    icon: <TextGlyph>U</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleUnderline().run(),
    markdown: { text: "<u></u>", cursor: 3 },
    source: (handle) => handle.wrapSelection("<u>", "</u>"),
  },
  {
    id: "strike",
    inline: true,
    keywords: ["strikethrough", "cross out", "del"],
    label: "Strikethrough",
    hint: "Cross out the selection",
    icon: <TextGlyph>S</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleStrike().run(),
    markdown: { text: "~~~~", cursor: 2 },
    source: (handle) => handle.wrapSelection("~~"),
  },
  {
    id: "inline-code",
    inline: true,
    keywords: ["monospace", "tick", "backtick"],
    label: "Inline code",
    hint: "Code inside a sentence",
    icon: <TextGlyph>`</TextGlyph>,
    rich: (editor) => editor.chain().focus().toggleCode().run(),
    markdown: { text: "``", cursor: 1 },
    source: (handle) => handle.wrapSelection("`"),
  },
  {
    id: "break",
    inline: true,
    keywords: ["newline", "br", "hard break"],
    label: "Line break",
    hint: "Break the line without starting a paragraph",
    icon: <Glyph d="M13 3.5v4a2 2 0 0 1-2 2H3.5M6 7 3.5 9.5 6 12" />,
    rich: (editor) => editor.chain().focus().setHardBreak().run(),
    // Two trailing spaces is the portable hard break; a backslash is not
    // understood by every renderer.
    markdown: { text: "  \n" },
  },
  {
    id: "footnote",
    inline: true,
    keywords: ["reference", "citation", "note"],
    label: "Footnote",
    hint: "A numbered note collected at the end",
    icon: <TextGlyph>[^]</TextGlyph>,
    // remark-gfm renders footnotes, but Tiptap has no node for them, so this
    // is offered only where it round-trips: the raw Markdown views.
    availableIn: "source",
    rich: () => undefined,
    markdown: { text: "[^1]\n\n[^1]: ", cursor: 4 },
  },
  {
    id: "frontmatter",
    inline: true,
    keywords: ["yaml", "metadata", "tags", "title"],
    label: "Front matter",
    hint: "YAML metadata block at the top of the note",
    icon: <TextGlyph>---</TextGlyph>,
    // The properties panel writes this too; here it is for people editing raw.
    availableIn: "source",
    rich: () => undefined,
    markdown: { text: "---\ntitle: \ntags: []\n---\n", cursor: 11 },
  },
];

/** Which surface is asking. Rich text and raw Markdown differ in what they can hold. */
export type InsertSurface = "rich" | "source";

/** The definitions a surface can actually apply. */
export function insertDefinitionsFor(surface: InsertSurface): InsertDefinition[] {
  return INSERT_DEFINITIONS.filter(
    (definition) =>
      (definition.availableIn ?? "both") === "both" || definition.availableIn === surface,
  );
}

/** Toolbar-shaped view of the definitions, without the apply functions. */
export function insertActionsFor(surface: InsertSurface): InsertAction[] {
  return insertDefinitionsFor(surface).map(({ id, label, hint, icon, primary }) => ({
    id,
    label,
    hint,
    icon,
    ...(primary ? { primary } : {}),
  }));
}

/** The actions that add something new, rather than change what is there. */
const ADDS_SOMETHING = new Set([
  "diagram",
  "flashcard",
  "canvas",
  "reading",
  "live-code",
  "course",
  "deck",
  "hands-free",
  "decision",
  "table",
  "equation",
  "chemistry",
  "divider",
  "image",
  "youtube",
  "break",
  "footnote",
]);

/** Applies an action to the rich-text editor. */
export function runRichAction(editor: Editor, id: string, context: ActionContext = {}): void {
  // Picking an image or a link is a question for the app, which knows whether
  // there is anywhere to upload to. Without one, the old prompt still works.
  if (id === "image" && context.requestImage) {
    editor.commands.setTextSelection(editor.state.selection.to);
    return context.requestImage();
  }
  if (id === "link" && context.requestLink) return context.requestLink();

  const definition = INSERT_DEFINITIONS.find((candidate) => candidate.id === id);
  if (!definition) return;

  // Enter makes a line rather than a paragraph here, so one paragraph is
  // usually several visible lines and a block command handed the paragraph
  // takes every one of them. The slash menu has always done this; the toolbar
  // did not, so pressing a list button on the third line of a paragraph turned
  // the two above it into list items as well.
  // Something new goes after the words that are selected. Without this it took
  // their place, and the words were gone.
  const { empty, to } = editor.state.selection;
  const beside = !empty && ADDS_SOMETHING.has(id);
  if (beside) editor.commands.setTextSelection(to);

  if (!definition.inline) isolateCurrentLine(editor);
  if (beside && !definition.inline) {
    const { $to } = editor.state.selection;
    if ($to.parent.isTextblock) editor.commands.setTextSelection($to.end());
  }

  definition.rich(editor);
}

/** Applies an action to a CodeMirror source editor, at the caret. */
export function runSourceAction(
  handle: SourceEditorHandle | null,
  id: string,
  context: ActionContext = {},
): void {
  if (id === "image" && context.requestImage) return context.requestImage();
  if (id === "link" && context.requestLink) return context.requestLink();

  const definition = INSERT_DEFINITIONS.find((item) => item.id === id);
  if (!definition || !handle) return;

  if (definition.id === "image") {
    const url = promptImageUrl();
    if (url) handle.insertAtCursor(`![](${url})`, 2);
    return;
  }

  if (definition.id === "link") {
    const url = window.prompt("Link URL");
    if (url && !/^(https?:\/\/|mailto:)/i.test(url)) {
      window.alert("Please use an http://, https:// or mailto: link.");
      return;
    }
    // With text selected the link takes it as its label, which is what
    // selecting a word and pressing "Link" is asking for.
    const label = handle.selection();
    handle.insertAtCursor(`[${label}](${url ?? "https://"})`, label ? undefined : 1);
    return;
  }

  // Definitions that understand a selection get to act on it; the rest type
  // their snippet at the caret, as the `/` menu does.
  if (definition.source) {
    definition.source(handle);
    return;
  }

  const { text, cursor } = definition.markdown;
  const selected = ADDS_SOMETHING.has(id) ? handle.selection() : "";
  if (!selected) {
    handle.insertAtCursor(text, cursor);
    return;
  }
  // Beside the selected words, not instead of them.
  const before = definition.inline ? selected : `${selected}\n\n`;
  handle.insertAtCursor(
    definition.inline ? before + text : `${before}${text}\n\n`,
    before.length + (cursor ?? text.length),
  );
}

// ─── Icon helpers ───────────────────────────────────────────────────────────

function Glyph({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path className="fl-tint" d={closedShapes(d)} stroke="none" />
      <path d={d} />
    </svg>
  );
}

function TextGlyph({ children }: { children: React.ReactNode }) {
  return (
    <span aria-hidden="true" className="text-[11px] font-semibold leading-none">
      {children}
    </span>
  );
}

/**
 * How well one action answers a slash query.
 *
 * Higher is better; `null` means no match at all.
 *
 * The `id` is searched alongside the label, which is the whole point of this
 * function existing rather than a bare `includes`. Every id here is the name
 * somebody would actually type — `h1`, `h2`, `code`, `table`, `hr` — and none
 * of them appear in the corresponding label, so `/h1` used to match nothing,
 * close the menu, and leave the literal text `/h1` sitting in the note. That
 * reads as the feature being broken, because from the outside it is.
 *
 * Ranking matters as much as matching: `/h` should offer Heading 1 before it
 * offers "Strikethrough", which contains an `h` in the middle of a word.
 */
function scoreInsertAction(action: InsertDefinition, needle: string): number | null {
  const id = action.id.toLowerCase();
  const label = action.label.toLowerCase();

  if (id === needle) return 100;
  if (label === needle) return 95;
  if (id.startsWith(needle)) return 80;
  if (label.startsWith(needle)) return 70;

  // A word inside the label — "list" finding "Bulleted list".
  if (label.split(/\s+/).some((word) => word.startsWith(needle))) return 60;

  const keywords = action.keywords ?? [];
  if (keywords.some((keyword) => keyword === needle)) return 55;
  if (keywords.some((keyword) => keyword.startsWith(needle))) return 45;

  if (label.includes(needle)) return 30;
  if (keywords.some((keyword) => keyword.includes(needle))) return 20;
  if (id.includes(needle)) return 15;

  return null;
}

/**
 * Filters a surface's action list by a query typed after a slash.
 *
 * Best match first, and ties broken by the order the definitions are declared
 * in, so the list does not reshuffle unpredictably between keystrokes.
 */
export function filterInsertActions(
  query: string,
  surface: InsertSurface = "rich",
): InsertDefinition[] {
  const available = insertDefinitionsFor(surface);
  const needle = query.trim().toLowerCase();
  if (!needle) return available;

  return available
    .map((action, index) => ({ action, index, score: scoreInsertAction(action, needle) }))
    .filter(
      (entry): entry is { action: InsertDefinition; index: number; score: number } =>
        entry.score !== null,
    )
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.action);
}
