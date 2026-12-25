import { withoutCanvases } from "./canvas-text";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { visit } from "unist-util-visit";
import { toString as mdastToString } from "mdast-util-to-string";
import GithubSlugger from "github-slugger";
import type { Root, Code, Heading, ListItem } from "mdast";
import { extractWikilinks, maskCode } from "./wikilinks";

/** Reusable parser — building the unified pipeline per call is measurably slower. */
const parser = unified().use(remarkParse).use(remarkGfm);

export function parseToAst(markdown: string): Root {
  return parser.parse(markdown) as Root;
}

/**
 * The same, for something that only reads the tree.
 *
 * The outline and the statistics ask for one note right after each other, and
 * reading a long note is nearly all of the work in both.
 */
let latest: { markdown: string; tree: Root } | null = null;
function readTree(markdown: string): Root {
  if (latest?.markdown !== markdown) latest = { markdown, tree: parseToAst(markdown) };
  return latest.tree;
}

export interface OutlineEntry {
  depth: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  /** GitHub-compatible anchor slug, deduplicated across the document. */
  slug: string;
  /** 1-based line number of the heading in the source. */
  line: number;
}

/** Extracts the heading outline, used by the table-of-contents panel. */
export function extractOutline(markdown: string): OutlineEntry[] {
  const slugger = new GithubSlugger();
  const out: OutlineEntry[] = [];

  visit(readTree(markdown), "heading", (node: Heading) => {
    const text = mdastToString(node).trim();
    if (!text) return;
    out.push({
      depth: node.depth,
      text,
      slug: slugger.slug(text),
      line: node.position?.start.line ?? 0,
    });
  });

  return out;
}

export interface DiagramBlock {
  /** Mermaid source inside the fence. */
  code: string;
  /** Character offsets of the whole fenced block in the source. */
  start: number;
  end: number;
}

/** Finds every ```mermaid fenced block, for export and preview rendering. */
export function extractMermaidBlocks(markdown: string): DiagramBlock[] {
  const blocks: DiagramBlock[] = [];

  visit(readTree(markdown), "code", (node: Code) => {
    if (node.lang !== "mermaid") return;
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;
    blocks.push({ code: node.value, start, end });
  });

  return blocks;
}

export interface DocumentStats {
  words: number;
  characters: number;
  /** Characters excluding whitespace. */
  charactersNoSpaces: number;
  headings: number;
  /** Fenced and indented code blocks, mermaid ones included. */
  codeBlocks: number;
  /** The mermaid subset of `codeBlocks`. */
  diagrams: number;
  /**
   * Inline and reference links, and `[[wikilinks]]` (embeds are not links).
   * An image inside a link counts as both.
   */
  links: number;
  images: number;
  tasks: { total: number; done: number };
  /** Estimated minutes, minimum 1 for non-empty documents. */
  readingMinutes: number;
}

const WORD_RE = /[\p{L}\p{N}][\p{L}\p{M}\p{N}\u200c\u200d'’-]*/gu;
/**
 * The markup a coloured highlight or an underline is written as.
 *
 * It is markup, not writing: counting `mark class fl hl blue` as five words
 * made the word count jump every time somebody highlighted a sentence, which
 * is the opposite of what a word count is for.
 */
const FORMATTING_TAG_RE = /<\/?(?:mark(?: class="fl-hl-[a-z]+")?|u)>/g;

/**
 * Words in a document, ignoring highlight and underline markup.
 *
 * Split out of `documentStats` because the history timeline needs this one
 * number for every revision of a note and nothing else it computes: parsing
 * thirty revisions to markdown ASTs to count words would be thirty parses
 * spent on a figure a regular expression already has.
 */
export function countWords(markdown: string): number {
  const found = withoutCanvases(markdown).replace(FORMATTING_TAG_RE, "").match(WORD_RE) ?? [];
  let words = 0;
  for (const word of found) words += UNSPACED_RE.test(word) ? wordsWithin(word) : 1;
  return words;
}

/** Scripts written without spaces between the words. */
const UNSPACED_RE =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const UNSPACED_ALL_RE = new RegExp(UNSPACED_RE.source, "gu");

let splitter: Intl.Segmenter | null = null;

/** Words in a run without spaces, found by the browser's own dictionary. */
function wordsWithin(run: string): number {
  if (typeof Intl.Segmenter === "undefined") {
    return Math.ceil((run.match(UNSPACED_ALL_RE)?.length ?? 1) / 2);
  }
  splitter ??= new Intl.Segmenter(undefined, { granularity: "word" });
  let words = 0;
  for (const part of splitter.segment(run)) if (part.isWordLike) words += 1;
  return words;
}

/**
 * Minutes to read a text: 225 words, or 500 characters of a script without
 * spaces, a minute.
 */
function minutesFor(prose: string, words: number): number {
  if (words === 0) return 0;
  const characters = prose.match(UNSPACED_ALL_RE)?.length ?? 0;
  const spaced =
    characters === 0
      ? words
      : (prose.match(WORD_RE)?.filter((word) => !UNSPACED_RE.test(word)).length ?? 0);
  return Math.max(1, Math.round(spaced / 225 + characters / 500));
}

/** Cheap document statistics for the properties panel. */
export function documentStats(source: string): DocumentStats {
  const markdown = withoutCanvases(source);
  const prose = markdown.replace(FORMATTING_TAG_RE, "");
  const words = countWords(markdown);

  let total = 0;
  let done = 0;

  // One parse and one walk. This used to call extractOutline and
  // extractMermaidBlocks, which parsed the whole document again each — three
  // passes to answer four questions, on a function the panel calls on every
  // keystroke.
  let headings = 0;
  let codeBlocks = 0;
  let diagrams = 0;
  // A `[[wikilink]]` is not a link to the markdown parser, but it is the
  // link people write most in a notebook; leaving it out showed "Links 0"
  // beside a Links panel full of them.
  let links = extractWikilinks(markdown).filter((link) => !link.embed).length;
  let images = 0;

  visit(readTree(markdown), (node) => {
    switch (node.type) {
      case "heading":
        // Matches extractOutline, which leaves out headings with no text.
        if (mdastToString(node).trim()) headings += 1;
        break;
      case "code":
        codeBlocks += 1;
        if ((node as Code).lang === "mermaid") diagrams += 1;
        break;
      case "link":
      case "linkReference":
        links += 1;
        break;
      case "image":
      case "imageReference":
        images += 1;
        break;
      // Read from the tree rather than matched line by line, so a checklist
      // shown inside a code block is not counted as work to do.
      case "listItem": {
        const { checked } = node as ListItem;
        if (typeof checked === "boolean") {
          total += 1;
          if (checked) done += 1;
        }
        break;
      }
    }
  });

  return {
    words,
    characters: prose.length,
    charactersNoSpaces: prose.replace(/\s/g, "").length,
    headings,
    codeBlocks,
    diagrams,
    links,
    images,
    tasks: { total, done },
    readingMinutes: minutesFor(prose, words),
  };
}

/** A line that could be, or could finish, a first-level heading. */
const TITLE_LINE_RE = /^[ \t>*+\-\d.)]*(?:#(?:[ \t].*)?|=+[ \t]*)$/gm;

/**
 * The first H1 of a note, without parsing all of it.
 *
 * This is asked of every note in the notebook, several times over, and of the
 * open note on every keystroke. What comes after a line cannot stop it being a
 * heading, so parsing down to the first candidate is enough; most notes answer
 * from their first line, or have no candidate and need no parsing at all.
 */
function firstTitle(markdown: string): string | null {
  const h1 = (text: string) => extractOutline(text).find((entry) => entry.depth === 1)?.text;
  let tries = 0;
  for (const match of markdown.matchAll(TITLE_LINE_RE)) {
    const end = match.index + match[0].length;
    // A reference link takes its text from a definition further down, and code
    // full of `# comments` is cheaper to parse once than line by line.
    if (match[0].includes("[") || (tries += 1) > 3) return h1(markdown) ?? null;
    const found = h1(markdown.slice(0, end));
    if (found) return found;
  }
  return null;
}

/**
 * Works out a display title for a note, in priority order:
 * frontmatter title → first H1 → filename without extension.
 */
export function deriveTitle(markdown: string, frontmatterTitle: unknown, path: string): string {
  if (typeof frontmatterTitle === "string" && frontmatterTitle.trim()) {
    return frontmatterTitle.trim();
  }

  const heading = firstTitle(markdown);
  if (heading) return heading;

  const base = path.split("/").pop() ?? "Untitled";
  return base.replace(/\.mdx?$/i, "") || "Untitled";
}

/** Collects tags from frontmatter and inline `#tag` mentions. */
export function extractTags(markdown: string, frontmatterTags: unknown): string[] {
  const tags = new Set<string>();

  if (Array.isArray(frontmatterTags)) {
    for (const t of frontmatterTags) {
      if (typeof t === "string" && t.trim()) tags.add(t.trim());
    }
  }

  // Only match hashtags that begin a word, and skip markdown headings (`# foo`)
  // by requiring a non-space character straight after the hash.
  // Not in code, where `#include` and `#main` mean something else.
  for (const match of maskCode(markdown).matchAll(/(?:^|[\s(])#([\p{L}][\p{L}\p{N}_/-]*)/gu)) {
    if (match[1]) tags.add(match[1]);
  }

  return [...tags].sort();
}
