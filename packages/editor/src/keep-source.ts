import type { Node as ProseNode } from "@tiptap/pm/model";

/**
 * Keeps the original text of every block nobody touched.
 *
 * Rich view turns a file into a document and writes the document back out. A
 * document cannot say everything a file can — which bullet was used, how a
 * table was padded, an HTML comment, a callout, a link definition — so writing
 * all of it back rewrote parts of the note nobody had been near.
 *
 * So the file is cut into its top-level blocks, each remembered with the nodes
 * it became. When the note is written, a block whose nodes are unchanged is
 * written as it was found, byte for byte, and only the others are serialised.
 * An undo makes the nodes equal again, which brings the original text back.
 */

/** The part of a markdown-it token this reads. */
export interface BlockToken {
  type: string;
  level: number;
  nesting: number;
  map: [number, number] | null;
}

export interface SourceReader {
  /** Block tokens of a markdown text. */
  tokens: (markdown: string) => BlockToken[];
  /** The top-level nodes a piece of markdown becomes on its own. */
  nodes: (markdown: string) => ProseNode[];
  /** Markdown for some nodes that have no original text, in the manner of the file. */
  write: (nodes: ProseNode[], source: string) => string;
}

interface Unit {
  text: string;
  /** Empty for text the document does not show, like a link definition. */
  nodes: ProseNode[];
  /** What stood between this and the next one. */
  gap: string;
}

/** The node a kind of block nearly always becomes. */
const USUAL: Record<string, string> = {
  heading_open: "heading",
  hr: "horizontalRule",
  bullet_list_open: "bulletList",
  ordered_list_open: "orderedList",
  table_open: "table",
  blockquote_open: "blockquote",
  paragraph_open: "paragraph",
  fence: "codeBlock",
  code_block: "codeBlock",
};

const letters = (text: string) => text.replace(/[^\p{L}\p{N}]+/gu, "");

const isEmptyParagraph = (node: ProseNode) =>
  node.type.name === "paragraph" && node.content.size === 0;

/** Whether a node could have come from this text, judged by how its words begin. */
function readsLike(node: ProseNode, text: string): boolean {
  const start = letters(node.textContent.slice(0, 80)).slice(0, 24);
  return letters(text).includes(start);
}

export class SourceKeeper {
  private source = "";
  private loaded: ProseNode[] = [];
  private units: Unit[] | null = null;
  private lead = "";
  private tail = "";
  private byNode = new Map<ProseNode, number>();
  private byText = new Map<string, number[]>();

  constructor(private readonly reader: SourceReader) {}

  /** Remembers a file and the document it was just read into. */
  load(source: string, doc: ProseNode): void {
    this.source = source;
    this.loaded = [...doc.children];
    // Worked out at the first edit: most notes that are opened are only read.
    this.units = null;
  }

  write(doc: ProseNode): string {
    const nodes = [...doc.children];
    if (this.untouched(nodes)) return this.source;

    const units = (this.units ??= this.split());
    const pieces: { text: string; from: number; to: number }[] = [];
    const written = new Set<number>();
    let changed: ProseNode[] = [];

    const writeHidden = (at: number) => {
      for (let i = at; i < units.length && units[i]!.nodes.length === 0; i += 1) {
        if (written.has(i)) continue;
        written.add(i);
        pieces.push({ text: units[i]!.text, from: i, to: i });
      }
    };
    const flush = (next: number) => {
      if (changed.length === 0) return;
      const text = this.reader.write(changed, this.source).replace(/^\n+|\n+$/g, "");
      if (text) {
        // The blocks this stands in for, when it plainly replaces them: then
        // what separated them from their neighbours still applies.
        const from = (pieces.at(-1)?.to ?? -1) + 1;
        const before = units.slice(from, next).flatMap((unit) => unit.nodes);
        const same =
          from < next &&
          before.length === changed.length &&
          before.every((node, at) => node.type === changed[at]!.type);
        pieces.push({ text, from: same ? from : -2, to: same ? next - 1 : -2 });
      }
      changed = [];
    };

    writeHidden(0);
    for (let at = 0; at < nodes.length;) {
      const found = this.find(nodes, at);
      if (found === null) {
        changed.push(nodes[at]!);
        at += 1;
        continue;
      }
      flush(found);
      // Hidden text whose own neighbours were rewritten is never dropped.
      for (let i = 0; i < found; i += 1) if (units[i]!.nodes.length === 0) writeHidden(i);
      pieces.push({ text: units[found]!.text, from: found, to: found });
      writeHidden(found + 1);
      at += units[found]!.nodes.length;
    }
    flush(units.length);
    units.forEach((unit, i) => unit.nodes.length === 0 && writeHidden(i));

    let out = this.lead;
    pieces.forEach((piece, at) => {
      const previous = pieces[at - 1];
      if (previous) {
        out +=
          previous.to >= 0 && previous.to + 1 === piece.from ? units[previous.to]!.gap : "\n\n";
      }
      out += piece.text;
    });
    out += this.tail;
    return this.source.includes("\r\n") ? out.replace(/\r?\n/g, "\r\n") : out;
  }

  private untouched(nodes: ProseNode[]): boolean {
    const length = Math.max(nodes.length, this.loaded.length);
    for (let i = 0; i < length; i += 1) {
      const now = nodes[i];
      const then = this.loaded[i];
      if (now === then) continue;
      // An empty last line, added so there is somewhere to click.
      if (now && !then && isEmptyParagraph(now)) continue;
      if (then && !now && isEmptyParagraph(then)) continue;
      return false;
    }
    return true;
  }

  /** The unit that starts at this node, if all of its nodes are still there. */
  private find(nodes: ProseNode[], at: number): number | null {
    const units = this.units!;
    const node = nodes[at]!;
    const whole = (index: number) =>
      units[index]!.nodes.every((part, i) => nodes[at + i] === part || nodes[at + i]?.eq(part));

    const known = this.byNode.get(node);
    if (known !== undefined) return whole(known) ? known : null;
    for (const index of this.byText.get(textKey(node)) ?? []) if (whole(index)) return index;
    return null;
  }

  private split(): Unit[] {
    const text = this.source.replace(/\r\n/g, "\n");
    const lines = text.split("\n");
    const blank = (line: string | undefined) => !line?.trim();

    // Where each block starts and ends, in lines. Anything the parser passed
    // over in silence becomes a block of its own, with nothing to show for it.
    const spans: { from: number; to: number; type: string | null }[] = [];
    let line = 0;
    const cover = (from: number, to: number, type: string | null) => {
      while (from < to && blank(lines[from])) from += 1;
      while (to > from && blank(lines[to - 1])) to -= 1;
      if (from < to) spans.push({ from, to, type });
    };
    for (const token of this.reader.tokens(text)) {
      if (token.level !== 0 || token.nesting < 0 || !token.map) continue;
      const [from, to] = token.map;
      if (from < line) continue;
      cover(line, from, null);
      cover(from, to, token.type);
      line = to;
    }
    cover(line, lines.length, null);

    const between = (from: number, to: number) => lines.slice(from, to).join("\n");
    const units: Unit[] = spans.map((span, i) => ({
      text: between(span.from, span.to),
      nodes: [],
      gap: spans[i + 1] ? "\n".repeat(spans[i + 1]!.from - span.to + 1) : "",
    }));
    this.lead = spans[0] ? "\n".repeat(spans[0].from) : "";
    this.tail = /\s*$/.exec(text)![0].replace(/[^\n]/g, "");

    const nodes = [...this.loaded];
    while (nodes.length > 0 && isEmptyParagraph(nodes.at(-1)!)) nodes.pop();

    // Matched from the front, and from the back if something in the middle
    // does not add up. What is left between the two is kept as one block.
    let first = 0;
    let head = 0;
    for (; first < units.length; first += 1) {
      const count = this.count(units[first]!.text, spans[first]!.type, nodes, head, 1);
      if (count === null) break;
      units[first]!.nodes = nodes.slice(head, head + count);
      head += count;
    }

    let result = units;
    if (first < units.length || head < nodes.length) {
      let last = units.length - 1;
      let end = nodes.length;
      for (; last > first; last -= 1) {
        const count = this.count(units[last]!.text, spans[last]!.type, nodes, end, -1);
        if (count === null || end - count < head) break;
        units[last]!.nodes = nodes.slice(end - count, end);
        end -= count;
      }
      if (first >= units.length) first = units.length - 1;
      if (first < 0) return [];
      const from = Math.min(first, last);
      const lump: Unit = {
        text: between(spans[from]!.from, spans[last]!.to),
        nodes: [...units[from]!.nodes, ...nodes.slice(head, end)],
        gap: units[last]!.gap,
      };
      result = [...units.slice(0, from), lump, ...units.slice(last + 1)];
    }

    this.byNode = new Map();
    this.byText = new Map();
    result.forEach((unit, index) => {
      const node = unit.nodes[0];
      if (!node) return;
      this.byNode.set(node, index);
      const key = textKey(node);
      this.byText.set(key, [...(this.byText.get(key) ?? []), index]);
    });
    return result;
  }

  /** How many of the nodes on this side a block became, or null if unsure. */
  private count(
    text: string,
    type: string | null,
    nodes: ProseNode[],
    at: number,
    side: 1 | -1,
  ): number | null {
    if (type === null) return 0;
    const next = side === 1 ? nodes[at] : nodes[at - 1];
    const mayDivide = /!\[/.test(text) || (/_list_/.test(type) && /\[[ xX]\]/.test(text));
    if (next && !mayDivide && next.type.name === USUAL[type] && readsLike(next, text)) return 1;

    const parsed = this.reader.nodes(text).filter((node) => !isEmptyParagraph(node));
    const start = side === 1 ? at : at - parsed.length;
    const agrees = parsed.every((node, i) => {
      const actual = nodes[start + i];
      if (!actual) return false;
      return actual.eq(node) || (actual.type === node.type && readsLike(actual, text));
    });
    return agrees ? parsed.length : null;
  }
}

const textKey = (node: ProseNode) => `${node.type.name}\n${node.textContent}`;
