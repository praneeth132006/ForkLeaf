import { guessLanguage, isShellCommand } from "./languages";

/**
 * What a paste actually is.
 *
 * Text arriving from the clipboard is the one place this editor gets content
 * it did not shape itself, and the shape it arrives in is usually wrong for a
 * notebook. Two failures happened constantly:
 *
 * A script or a list of shell commands pasted as prose — one paragraph per
 * line, a blank line of margin between every one of them, no monospace and no
 * highlighting. Turning that into code afterwards was worse, because a
 * selection of twenty paragraphs became twenty code blocks.
 *
 * And notes apps that write one `<p>` per *line* rather than per paragraph.
 * ProseMirror is right to trust the HTML it is handed, and the result is a
 * page of single lines each sitting in its own paragraph, spaced as if every
 * line were a new thought.
 *
 * These are the decisions behind fixing both, kept away from the editor so
 * they can be tested as what they are: guesses about text.
 */

/** Everything with something on it, trailing spaces removed. */
function contentLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .filter((line) => line.trim() !== "");
}

/** Marks of a line of code rather than a line of writing. */
const CODE_LINE_SIGNALS: readonly RegExp[] = [
  // Punctuation no sentence ends on.
  /[;{}]\s*$/,
  /^\s*[)}\]]+[;,]?\s*$/,
  // A comment, in any of the languages that spell it differently.
  /^\s*(#|\/\/|\/\*|\*\/|--\s|<!--)/,
  // An assignment, but not "Total: 40" — the right-hand side has to look like
  // a value rather than the rest of an English sentence.
  /^\s*(const|let|var|val|my|export|local)?\s*[\w.$[\]-]+\s*(=|:=|\+=|\|\|=)\s*\S/,
  // A call, a definition, or an index.
  /\w+\([^)]*\)/,
  /^\s*(function|def|fun|fn|class|struct|impl|interface|module|package|import|from|require|return|if|elif|else|for|while|switch|case|try|catch|finally|echo|print|printf|puts|end|fi|done|then|do)\b/,
  // Shell furniture: flags, pipes, redirects, variables, relative paths.
  /(^|\s)-{1,2}[a-zA-Z][\w-]*(\s|=|$)/,
  /\|\s*\w|>>?\s*\S|\$\{?\w+|&&|\.\/\S/,
  // Indented continuation, which prose in a notebook does not do.
  /^(\t| {2,})\S/,
  // Markup and tags.
  /^\s*<\/?[a-zA-Z][\w-]*/,
];

/** A comment is code whatever it says, however much it reads like a sentence. */
const COMMENT_LINE = /^\s*(#|\/\/|\/\*|\*\/|--\s|<!--)/;

function isCodeLine(line: string): boolean {
  // Indentation, a bracket or a leading `for` say nothing about a sentence.
  if (isProseLine(line)) return false;
  return CODE_LINE_SIGNALS.some((signal) => signal.test(line));
}

/** Characters a sentence has no use for and a program cannot do without. */
const CODE_CHARACTERS = /[{};=<>|$`\\]|\w\(|::|->|=>/;

/**
 * A line of writing, whatever it is dressed in.
 *
 * Copying a bulleted list off a web page hands over plain text with every item
 * indented, and indentation is one of the signals above — so four bullets of
 * prose used to be four "lines of code" and the paste became a code block. A
 * line of six or more ordinary words with none of the punctuation code needs
 * is a sentence, and no amount of leading whitespace changes that.
 */
export function isProseLine(line: string): boolean {
  const trimmed = line.trim();
  if (COMMENT_LINE.test(trimmed) || CODE_CHARACTERS.test(trimmed)) return false;

  // `git commit -m "Say what changed"` is mostly words, and is a command.
  if (isShellCommand(trimmed) && /\s--?[a-zA-Z]/.test(trimmed)) return false;

  const words = trimmed.split(/\s+/);
  if (words.length < 6) return false;

  const plain = words.filter((word) =>
    /^[("'‘“]?[\p{L}][\p{L}\p{M}'’-]*[)"'’”]?[.,:;!?]?$/u.test(word),
  );
  return plain.length / words.length >= 0.8;
}

/** Shell punctuation strong enough to say what the whole block is. */
const SHELL_STRONG = /(^|\s)-{1,2}[a-zA-Z][\w-]*(\s|=|$)|\|\s*\w|>>?\s*\S|\$\{?\w+|&&|\.\/\S/;

/** A bare command and its arguments: `whois tcm-sec.com`. */
const COMMAND_LINE = /^[a-z][\w./-]*(\s+\S+){1,5}$/;

/**
 * A command judged by the company it keeps.
 *
 * Half the lines in a list of shell commands have nothing in them but words —
 * `whois tcm-sec.com`, `assetfinder tcm-sec.com` — and on their own they are
 * indistinguishable from a note to self. Read next to a line carrying a pipe
 * or a flag, they are obviously the same kind of thing, and that context is
 * what this asks for: it only counts when the paste has already shown its
 * hand. Anything ending in sentence punctuation is a sentence, not a command.
 */
function isCommandLine(line: string): boolean {
  const trimmed = line.trim();
  if (/[.,;:!?]$/.test(trimmed)) return false;
  return COMMAND_LINE.test(trimmed);
}

/**
 * Whether a paste should become one code block.
 *
 * Conservative on purpose, and in one direction: mistaking prose for code puts
 * someone's writing in a monospace box they have to undo, while missing a
 * snippet leaves them exactly where they were before any of this existed. So a
 * single line never qualifies — "Meeting at 4pm (bring notes)" has a call in
 * it as far as any regex is concerned — and a clear majority of the lines have
 * to look like code, not just a couple of them.
 */
export function looksLikeCode(text: string): boolean {
  const body = text.trim();
  if (body === "") return false;

  // A shebang is not ambiguous, whatever follows it.
  if (body.startsWith("#!")) return true;

  // Already fenced, or a markdown document that contains a fence: the markdown
  // parser makes a better job of that than anything here would.
  if (/^\s*```/m.test(body)) return false;

  const lines = contentLines(body);
  if (lines.length < 2) return false;

  // Signs only one language has, and hardly a sentence in sight. Asked before
  // the line count below, which reads a run of SQL keywords as writing, and
  // before the markdown check, which reads commented Python as headings.
  const prose = lines.filter(isProseLine).length;
  if (prose === 0 && lines.every(isShellCommand)) return true;
  if (prose / lines.length <= 0.2 && !isWrittenDocument(lines) && guessLanguage(body)?.certain) {
    return true;
  }

  // A markdown document is prose with punctuation, and its headings and
  // bullets trip the comment and flag signals. Left alone deliberately.
  if (looksLikeMarkdown(lines)) return false;

  const shellContext = lines.some((line) => SHELL_STRONG.test(line));
  const code = lines.filter(
    (line) => isCodeLine(line) || (shellContext && isCommandLine(line)),
  ).length;

  return code / lines.length >= 0.6;
}

/**
 * Whether one pasted line, on a line of its own, is code.
 *
 * Far stricter than the above: it has to end the way a statement does and carry
 * a sign of one particular language. `npm install` stays writing — so many
 * notes are a command and nothing else that boxing each would be a nuisance.
 */
export function isLoneStatement(text: string): boolean {
  const line = text.trim();
  if (line === "" || line.includes("\n") || line.startsWith("`") || isProseLine(line)) return false;
  if (!/[;{})\]>]$/.test(line)) return false;

  const guess = guessLanguage(line);
  if (!guess || guess.language === "bash") return false;
  return guess.certain || line.endsWith(";") || line.endsWith("{");
}

/** A heading with bullets under it, which no program is. */
function isWrittenDocument(lines: string[]): boolean {
  return (
    looksLikeMarkdown(lines) &&
    lines.some((line) => /^#{1,6}\s/.test(line)) &&
    lines.some((line) => /^\s{0,3}([-*+]|\d+\.)\s/.test(line))
  );
}

/** Headings, bullets and links: a document, not a program. */
function looksLikeMarkdown(lines: string[]): boolean {
  const markers = lines.filter((line) =>
    /^\s{0,3}(#{1,6}\s|[-*+]\s|\d+\.\s|>\s|\|.*\|)/.test(line),
  ).length;
  return markers / lines.length >= 0.5;
}

/**
 * The clipboard's own line spacing, made even.
 *
 * Sources vary in how many blank lines they put between things, and a paste
 * that arrives with three of them keeps all three. One is a paragraph break;
 * more than one is the same paragraph break with padding.
 */
export function evenSpacing(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+|\n+$/g, "");
}

/**
 * Pasted code, exactly as it was written.
 *
 * Only the line endings and the blank lines around it change. The gaps inside
 * are the author's: Python puts two lines between functions on purpose.
 */
export function codeText(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(/^(?:[ \t]*\n)+|\s+$/g, "");
}

/**
 * Whether pasted HTML is a document the source already laid out.
 *
 * A list, a heading or a quote copied off a web page or out of a chat reply is
 * writing with structure, and ProseMirror rebuilds that structure faithfully.
 * Its plain-text flavour is the worst reading of the same paste — bullets
 * become indented lines, which is what code looks like — so when the HTML says
 * this much, the plain text is not consulted at all. The same goes for a table,
 * whose cells may well be full of code. A `<pre>` means the source did have code
 * in it, so there it takes a heading as well to call the whole thing a document.
 */
export function isStructuredDocument(html: string, parse: (html: string) => Document): boolean {
  const body = parse(html).body;
  if (!body) return false;
  if (Array.from(body.querySelectorAll("table")).some(isDataTable)) return true;
  if (body.querySelector(HEADINGS)) return true;
  if (body.querySelector("pre")) return false;
  if (body.querySelector("ul,ol,li,blockquote")) return true;

  // Paragraphs of prose, one `<p>` each: an article, not a script.
  return Array.from(body.querySelectorAll("p")).some((block) =>
    isProseLine(block.textContent ?? ""),
  );
}

/** A heading, including one a page built out of a `<div>`. */
const HEADINGS = "h1,h2,h3,h4,h5,h6,[role='heading']";

/**
 * Whether a table holds columns of something, rather than lines of code.
 *
 * Code viewers lay a file out as a table too: a line number, then the line.
 */
function isDataTable(table: Element): boolean {
  if (table.querySelector("th")) return true;
  const rows = Array.from(table.querySelectorAll("tr")).filter((row) => {
    const cells = Array.from(row.querySelectorAll("td"))
      .map((cell) => (cell.textContent ?? "").trim())
      .filter((text) => text !== "" && !/^[\d+-]+$/.test(text));
    return cells.length >= 2;
  });
  return rows.length >= 2;
}

/** A stretch of pasted plain text: a table's rows of cells, or lines. */
export type TextBlock = { table: string[][] } | { lines: string[] };

/**
 * The tables in plain text, where a page's columns arrive as tabs.
 *
 * All that is left of a table when only its text is pasted. A row starts on a
 * line with every one of its tabs; a line with none carries on the last cell,
 * which is how a line break inside a cell is written. Three columns at least,
 * as two are also how code lines up its comments. Null when there is no table.
 */
export function tablesInText(text: string): TextBlock[] | null {
  const blocks: TextBlock[] = [];
  let found = false;

  for (const chunk of text.replace(/\r\n?/g, "\n").split(/\n[ \t]*\n/)) {
    const lines = chunk.split("\n").filter((line) => line.trim() !== "");
    if (lines.length === 0) continue;
    const table = tableFrom(lines);
    if (table) found = true;
    blocks.push(table ? { table } : { lines });
  }
  return found ? blocks : null;
}

function tableFrom(lines: string[]): string[][] | null {
  const width = lines[0]!.split("\t").length;
  if (width < 3) return null;

  const rows: string[][] = [];
  for (const line of lines) {
    const cells = line.split("\t").map((cell) => cell.trim());
    if (cells.length === width) {
      // Nothing before the first tab is indentation, not a column.
      if (cells[0] === "") return null;
      rows.push(cells);
    } else if (cells.length === 1) {
      const last = rows.at(-1)!;
      last[width - 1] = [last[width - 1], cells[0]].filter(Boolean).join("\n");
    } else {
      return null;
    }
  }
  return rows.length >= 2 ? rows : null;
}

/** Elements that carry structure worth keeping exactly as the source had it. */
const STRUCTURAL = "h1,h2,h3,h4,h5,h6,ul,ol,li,table,tr,td,th,img,pre,code,blockquote,hr,figure";

/**
 * Whether pasted HTML is only lines of text dressed as blocks.
 *
 * Notes apps, chat clients and code panes on the web all emit one `<p>` or
 * `<div>` per line. ProseMirror believes them — correctly, in general — and
 * the result here is a run of one-line paragraphs with a paragraph's margin
 * between each, which is not what the source looked like and not what anybody
 * meant. When the HTML says nothing that the plain text does not, the plain
 * text is the better of the two: it goes through the markdown parser, where a
 * newline is a line break and a bare URL becomes a link.
 *
 * Anything with real structure in it — a heading, a list, a table, an image —
 * is left to ProseMirror, along with anything whose blocks are long enough to
 * be actual paragraphs, and anything carrying a link whose label is not just
 * its address, which is the one thing the plain text would lose.
 */
export function isLinesOfText(html: string, parse: (html: string) => Document): boolean {
  const body = parse(html).body;
  if (!body) return false;
  if (body.querySelector(STRUCTURAL)) return false;

  for (const anchor of Array.from(body.querySelectorAll("a"))) {
    const href = anchor.getAttribute("href") ?? "";
    const label = (anchor.textContent ?? "").trim();
    if (label !== "" && href !== "" && label !== href && href !== `${label}/`) return false;
  }

  const blocks = Array.from(body.querySelectorAll("p,div"));
  if (blocks.length < 2) return false;

  // A block long enough to wrap is a paragraph, and paragraphs keep their
  // spacing. This is the line between "a note written in lines" and "prose
  // copied off a web page".
  return blocks.every((block) => (block.textContent ?? "").trim().length <= 120);
}
