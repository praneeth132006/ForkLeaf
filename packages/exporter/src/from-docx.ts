import JSZip from "jszip";

/**
 * A Word document as Markdown.
 *
 * A `.docx` is a zip of XML. What a note can hold is read out of it: headings,
 * paragraphs, emphasis, links, lists and checkboxes, tables, quotes, code,
 * pictures and footnotes. What it cannot hold (page layout, fonts, comments,
 * text somebody has deleted with changes tracked) is left behind.
 *
 * It all happens on this device; nothing is uploaded to convert it.
 */

export interface WordPicture {
  /** The file's name, e.g. `image1.png`. */
  name: string;
  data: Uint8Array;
}

export interface WordNote {
  markdown: string;
  pictures: WordPicture[];
}

/** Word's own drawing formats (EMF, WMF) cannot be shown by a browser. */
const SHOWABLE = /\.(?:png|jpe?g|gif|webp|svg)$/i;

type Format = { bold: boolean; italic: boolean; strike: boolean; code: boolean };
const PLAIN: Format = { bold: false, italic: false, strike: false, code: false };

interface Piece {
  text: string;
  format: Format;
  /** Already Markdown: a picture, a footnote mark, a formula. */
  raw?: boolean;
}

interface Style {
  name: string;
  basedOn: string | null;
  outline: number | null;
}

interface Book {
  styles: Map<string, Style>;
  /** Number format by `numId/level`. */
  numbering: Map<string, string>;
  links: Map<string, string>;
  /** Picture names by relationship id. */
  pictures: Map<string, string>;
  usedNotes: string[];
  /** Folder the note's pictures go in, as a link would write it. */
  folder: string;
}

const kids = (node: Element, name?: string) =>
  Array.from(node.children).filter((child) => !name || child.localName === name);
const kid = (node: Element | null | undefined, name: string) =>
  node ? (kids(node, name)[0] ?? null) : null;
const attr = (node: Element | null | undefined, name: string) => {
  if (!node) return null;
  for (const each of Array.from(node.attributes)) if (each.localName === name) return each.value;
  return null;
};
/** `<w:b/>` is on, `<w:b w:val="0"/>` is off. */
const isOn = (node: Element | null) =>
  node !== null && !["0", "false", "none", "off"].includes(attr(node, "val") ?? "1");

function readXml(text: string | undefined): Element | null {
  if (!text) return null;
  const parsed = new DOMParser().parseFromString(text, "application/xml");
  return parsed.getElementsByTagName("parsererror").length > 0 ? null : parsed.documentElement;
}

/** An address with nothing in it that would end the link early. */
const linkable = (href: string) =>
  href.replace(/\s/g, "%20").replace(/\(/g, "%28").replace(/\)/g, "%29");

/** Characters that would turn into formatting nobody asked for. */
const escaped = (text: string) =>
  text
    .replace(/[\\`*[\]$]/g, "\\$&")
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, "\\_")
    .replace(/~~/g, "\\~~")
    .replace(/<(?=[a-z/!?])/gi, "\\<");

/** A paragraph that opens like a heading, quote or list without being one. */
const guardStart = (line: string) =>
  line.replace(/^(#{1,6}\s|>|[-+]\s)/, "\\$1").replace(/^(\d+)([.)]\s)/, "$1\\$2");

function dress(text: string, format: Format): string {
  const [, before = "", middle = "", after = ""] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text) ?? [];
  if (!middle) return text;
  let words = format.code
    ? middle.includes("`")
      ? `\`\` ${middle} \`\``
      : `\`${middle}\``
    : escaped(middle);
  if (format.bold) words = `**${words}**`;
  if (format.italic) words = `*${words}*`;
  if (format.strike) words = `~~${words}~~`;
  return before + words + after;
}

/** Word splits a sentence into runs at every edit; equal neighbours are one. */
function joinPieces(pieces: readonly Piece[]): string {
  const joined: Piece[] = [];
  for (const piece of pieces) {
    const last = joined.at(-1);
    const same =
      last &&
      !last.raw &&
      !piece.raw &&
      (Object.keys(PLAIN) as (keyof Format)[]).every(
        (each) => last.format[each] === piece.format[each],
      );
    if (same) last.text += piece.text;
    else joined.push({ ...piece });
  }
  return joined.map((piece) => (piece.raw ? piece.text : dress(piece.text, piece.format))).join("");
}

function styleName(book: Book, id: string | null): string {
  const names: string[] = [];
  for (let at = id, hops = 0; at && hops < 10; hops += 1) {
    const style = book.styles.get(at);
    if (!style) break;
    names.push(style.name);
    at = style.basedOn;
  }
  return names.join("|").toLowerCase();
}

function headingLevel(book: Book, id: string | null, own: Element | null): number | null {
  const direct = attr(kid(own, "outlineLvl"), "val");
  if (direct !== null && Number(direct) < 6) return Number(direct) + 1;
  for (let at = id, hops = 0; at && hops < 10; hops += 1) {
    const style = book.styles.get(at);
    if (!style) return null;
    const named = /^heading (\d)$/i.exec(style.name);
    if (named) return Math.min(6, Number(named[1]));
    if (/^title$/i.test(style.name)) return 1;
    if (style.outline !== null && style.outline < 6) return style.outline + 1;
    at = style.basedOn;
  }
  return null;
}

const CODE_STYLE = /\bcode\b|preformatted|\bsource\b|verbatim/;
const CODE_FONT = /courier|consolas|menlo|monaco|mono\b/i;

/** Emphasis a heading has anyway says nothing. */
function piecesOf(node: Element, book: Book, plainly: boolean): Piece[] {
  const pieces: Piece[] = [];
  for (const child of kids(node)) {
    switch (child.localName) {
      case "r":
        pieces.push(...runPieces(child, book, plainly));
        break;
      case "hyperlink": {
        const inside = joinPieces(piecesOf(child, book, plainly));
        const target = book.links.get(attr(child, "id") ?? "");
        const safe = target && /^(?:https?:|mailto:)/i.test(target) ? target : null;
        pieces.push({
          text: safe && inside.trim() ? `[${inside}](${linkable(safe)})` : inside,
          format: PLAIN,
          raw: true,
        });
        break;
      }
      case "oMath":
      case "oMathPara": {
        const formula = Array.from(child.getElementsByTagName("*"))
          .filter((each) => each.localName === "t")
          .map((each) => each.textContent ?? "")
          .join("");
        if (formula.trim()) pieces.push({ text: `$${formula.trim()}$`, format: PLAIN, raw: true });
        break;
      }
      case "sdt": {
        const box = kid(kid(child, "sdtPr"), "checkbox");
        const content = kid(child, "sdtContent");
        if (box) {
          const ticked = isOn(kid(box, "checked"));
          pieces.push({ text: ticked ? "☑" : "☐", format: PLAIN });
        } else if (content) pieces.push(...piecesOf(content, book, plainly));
        break;
      }
      case "ins":
      case "smartTag":
      case "fldSimple":
      case "customXml":
        pieces.push(...piecesOf(child, book, plainly));
        break;
      // `del` and `moveFrom` are text that is no longer in the document.
    }
  }
  return pieces;
}

function runPieces(run: Element, book: Book, plainly: boolean): Piece[] {
  const looks = kid(run, "rPr");
  if (isOn(kid(looks, "vanish"))) return [];
  const style = styleName(book, attr(kid(looks, "rStyle"), "val"));
  const font = attr(kid(looks, "rFonts"), "ascii") ?? "";
  const format: Format = plainly
    ? PLAIN
    : {
        bold: isOn(kid(looks, "b")) || /\bstrong\b/.test(style),
        italic: isOn(kid(looks, "i")) || /\bemphasis\b/.test(style),
        strike: isOn(kid(looks, "strike")),
        code: CODE_STYLE.test(style) || CODE_FONT.test(font),
      };
  const pieces: Piece[] = [];
  const read = (node: Element) => {
    for (const child of kids(node)) {
      switch (child.localName) {
        case "t":
          pieces.push({ text: child.textContent ?? "", format });
          break;
        case "tab":
          pieces.push({ text: " ", format });
          break;
        case "noBreakHyphen":
          pieces.push({ text: "-", format });
          break;
        case "br":
        case "cr":
          if (!["page", "column"].includes(attr(child, "type") ?? "")) {
            pieces.push({ text: "\n", format: PLAIN, raw: true });
          }
          break;
        case "footnoteReference":
        case "endnoteReference": {
          const id = `${child.localName === "endnoteReference" ? "e" : ""}${attr(child, "id")}`;
          if (!book.usedNotes.includes(id)) book.usedNotes.push(id);
          pieces.push({
            text: `[^${book.usedNotes.indexOf(id) + 1}]`,
            format: PLAIN,
            raw: true,
          });
          break;
        }
        case "AlternateContent":
          // The same thing twice, for newer and older versions of Word.
          read(kid(child, "Choice") ?? child);
          break;
        case "drawing":
        case "pict": {
          const all = Array.from(child.getElementsByTagName("*"));
          const about = all.find((each) => each.localName === "docPr");
          const words = (attr(about, "descr") ?? "").replace(/[\s[\]|]+/g, " ").trim();
          for (const each of all) {
            if (each.localName !== "blip" && each.localName !== "imagedata") continue;
            const name = book.pictures.get(attr(each, "embed") ?? attr(each, "id") ?? "");
            if (!name) continue;
            pieces.push({
              text: SHOWABLE.test(name)
                ? `![${words}](${book.folder}${encodeURIComponent(name)})`
                : `*(a picture that cannot be shown${words ? `: ${words}` : ""})*`,
              format: PLAIN,
              raw: true,
            });
          }
          break;
        }
      }
    }
  };
  read(run);
  return pieces;
}

type Block =
  | { kind: "text" | "table"; text: string }
  | { kind: "item"; text: string; level: number; marker: string }
  | { kind: "quote"; text: string }
  | { kind: "code"; text: string };

function paragraph(node: Element, book: Book): Block | null {
  const looks = kid(node, "pPr");
  const styleId = attr(kid(looks, "pStyle"), "val");
  const style = styleName(book, styleId);

  if (CODE_STYLE.test(style)) {
    const text = piecesOf(node, book, true)
      .map((piece) => piece.text)
      .join("");
    return { kind: "code", text };
  }

  const heading = headingLevel(book, styleId, looks);
  const text = joinPieces(piecesOf(node, book, heading !== null)).trim();
  if (!text) return null;
  if (heading !== null) {
    return { kind: "text", text: `${"#".repeat(heading)} ${text.replace(/\s*\n\s*/g, " ")}` };
  }

  const list = kid(looks, "numPr");
  const numId = attr(kid(list, "numId"), "val");
  const level = Number(attr(kid(list, "ilvl"), "val") ?? 0);
  const task = /^([☐☑☒])\s*/.exec(text);
  const listed =
    (numId !== null && numId !== "0") || /list (?:bullet|number|paragraph)/.test(style);
  if (task) {
    const box = task[1] === "☐" ? "[ ]" : "[x]";
    return { kind: "item", text: `${box} ${text.slice(task[0].length)}`, level, marker: "-" };
  }
  if (listed && (numId !== null || !/list paragraph/.test(style))) {
    const format = book.numbering.get(`${numId}/${level}`);
    const counted = format ? !["bullet", "none"].includes(format) : /list number/.test(style);
    return { kind: "item", text, level, marker: counted ? "1." : "-" };
  }
  // TextEdit, and people in a hurry, type the bullet instead of making a list.
  const typed = /^[•◦▪‣]\s+/.exec(text);
  if (typed) return { kind: "item", text: text.slice(typed[0].length), level: 0, marker: "-" };
  if (/\bquote\b|block text/.test(style)) return { kind: "quote", text };
  return { kind: "text", text: text.split("\n").map(guardStart).join("\n") };
}

function table(node: Element, book: Book): Block | null {
  const rows = kids(node, "tr").map((row) =>
    kids(row, "tc").flatMap((cell) => {
      const looks = kid(cell, "tcPr");
      const merged = kid(looks, "vMerge");
      const span = Math.max(1, Math.min(60, Number(attr(kid(looks, "gridSpan"), "val") ?? 1) || 1));
      const text =
        merged && attr(merged, "val") !== "restart"
          ? ""
          : blocksOf(cell, book)
              .map((block) => (block.kind === "item" ? `• ${block.text}` : block.text))
              .join("\n")
              .replace(/\|/g, "\\|")
              .replace(/\s*\n\s*/g, "<br>");
      return [text, ...Array.from({ length: span - 1 }, () => "")];
    }),
  );
  const width = Math.max(0, ...rows.map((row) => row.length));
  if (width === 0 || rows.every((row) => row.every((cell) => !cell))) return null;
  const line = (cells: string[]) =>
    `| ${Array.from({ length: width }, (_, at) => cells[at] ?? "").join(" | ")} |`;
  const [head = [], ...body] = rows;
  return {
    kind: "table",
    text: [line(head), line(Array.from({ length: width }, () => "---")), ...body.map(line)].join(
      "\n",
    ),
  };
}

function blocksOf(container: Element, book: Book): Block[] {
  const blocks: Block[] = [];
  for (const child of kids(container)) {
    if (child.localName === "p") {
      const block = paragraph(child, book);
      if (block) blocks.push(block);
    } else if (child.localName === "tbl") {
      const block = table(child, book);
      if (block) blocks.push(block);
    } else if (child.localName === "sdt") {
      const content = kid(child, "sdtContent");
      if (content) blocks.push(...blocksOf(content, book));
    } else if (child.localName === "ins" || child.localName === "customXml") {
      blocks.push(...blocksOf(child, book));
    }
  }
  return blocks;
}

function write(blocks: readonly Block[]): string {
  const parts: string[] = [];
  /** How far each open list level's text is set in, so a child lines up with it. */
  let indents: number[] = [];
  let before: Block | null = null;
  for (const block of blocks) {
    if (block.kind === "item") {
      if (before?.kind !== "item") indents = [];
      const level = Math.min(block.level, indents.length);
      const indent = indents.slice(0, level).reduce((sum, each) => sum + each, 0);
      indents = [...indents.slice(0, level), block.marker.length + 1];
      const pad = " ".repeat(indent + block.marker.length + 1);
      parts.push(
        `${before?.kind === "item" ? "\n" : "\n\n"}${" ".repeat(indent)}${block.marker} ${block.text.replace(/\n/g, `\n${pad}`)}`,
      );
    } else if (block.kind === "code") {
      // One paragraph per line of code: the fence closes when they stop.
      if (before?.kind === "code") parts.push(`\n${block.text}`);
      else parts.push(`\n\n\`\`\`\n${block.text}`);
    } else if (block.kind === "quote") {
      const text = `> ${block.text.replace(/\n/g, "\n> ")}`;
      parts.push(before?.kind === "quote" ? `\n>\n${text}` : `\n\n${text}`);
    } else {
      parts.push(`\n\n${block.text}`);
    }
    before = block;
  }
  // Fences are closed in a second pass, where a run of code ends.
  let out = "";
  blocks.forEach((block, at) => {
    out += parts[at];
    if (block.kind === "code" && blocks[at + 1]?.kind !== "code") out += "\n```";
  });
  return out.trim();
}

/**
 * Reads a Word document.
 *
 * `folder` is where its pictures will be, relative to the note and already
 * written as a link: `Report-pictures/`.
 */
export async function fromDocx(data: ArrayBuffer | Uint8Array, folder = ""): Promise<WordNote> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new Error("This is not a Word document, or it is locked with a password.");
  }
  const part = async (path: string) => readXml(await zip.file(path)?.async("string"));
  const [main, styleSheet, numbers, relations, footnotes, endnotes] = await Promise.all(
    [
      "word/document.xml",
      "word/styles.xml",
      "word/numbering.xml",
      "word/_rels/document.xml.rels",
      "word/footnotes.xml",
      "word/endnotes.xml",
    ].map(part),
  );
  const body = kid(main, "body");
  if (!body) throw new Error("This Word document has no text that can be read.");

  const styles = new Map<string, Style>();
  for (const style of styleSheet ? kids(styleSheet, "style") : []) {
    const outline = attr(kid(kid(style, "pPr"), "outlineLvl"), "val");
    styles.set(attr(style, "styleId") ?? "", {
      name: attr(kid(style, "name"), "val") ?? "",
      basedOn: attr(kid(style, "basedOn"), "val"),
      outline: outline === null ? null : Number(outline),
    });
  }

  const numbering = new Map<string, string>();
  const abstracts = new Map<string, Element>();
  for (const each of numbers ? kids(numbers, "abstractNum") : []) {
    abstracts.set(attr(each, "abstractNumId") ?? "", each);
  }
  for (const each of numbers ? kids(numbers, "num") : []) {
    const abstract = abstracts.get(attr(kid(each, "abstractNumId"), "val") ?? "");
    for (const level of abstract ? kids(abstract, "lvl") : []) {
      numbering.set(
        `${attr(each, "numId")}/${attr(level, "ilvl")}`,
        attr(kid(level, "numFmt"), "val") ?? "bullet",
      );
    }
  }

  const links = new Map<string, string>();
  const pictures = new Map<string, string>();
  const files = new Map<string, string>();
  for (const each of relations ? kids(relations, "Relationship") : []) {
    const id = attr(each, "Id") ?? "";
    const target = attr(each, "Target") ?? "";
    const type = attr(each, "Type") ?? "";
    if (/\/hyperlink$/.test(type)) links.set(id, target);
    if (/\/image$/.test(type) && attr(each, "TargetMode") !== "External") {
      const name = target.split("/").at(-1) ?? "";
      pictures.set(id, name);
      files.set(name, target.startsWith("/") ? target.slice(1) : `word/${target}`);
    }
  }

  const book: Book = { styles, numbering, links, pictures, usedNotes: [], folder };
  let markdown = write(blocksOf(body, book));

  const notes = new Map<string, Element>();
  for (const each of footnotes ? kids(footnotes, "footnote") : []) {
    notes.set(attr(each, "id") ?? "", each);
  }
  for (const each of endnotes ? kids(endnotes, "endnote") : []) {
    notes.set(`e${attr(each, "id")}`, each);
  }
  const written = [...book.usedNotes].map((id, at) => {
    const found = notes.get(id);
    const text = found
      ? blocksOf(found, book)
          .map((block) => block.text)
          .join(" ")
          .replace(/\s+/g, " ")
      : "";
    return `[^${at + 1}]: ${text}`;
  });
  if (written.length > 0) markdown += `\n\n${written.join("\n")}`;

  const kept: WordPicture[] = [];
  for (const [name, path] of files) {
    if (!SHOWABLE.test(name) || !markdown.includes(`(${folder}${encodeURIComponent(name)})`)) {
      continue;
    }
    const picture = await zip.file(path)?.async("uint8array");
    if (picture) kept.push({ name, data: picture });
  }
  return { markdown: `${markdown}\n`, pictures: kept };
}
