import {
  ARGUMENT_COLORS,
  argumentCardText,
  emptyCanvas,
  layoutArgument,
  newId,
  type Canvas,
  type CanvasEdge,
  type CanvasNode,
} from "@forkleaf/markdown-engine";
import { FOREIGN, FOREIGN_HEADING, readLabel } from "@/lib/argument-words";
import { plainText } from "@/lib/mind";
import { noteMapMarkdown } from "@/lib/note-map";

/**
 * Map the argument: an essay note as a tree of claim, reasons, evidence and
 * objections, drawn as a canvas right in the note.
 *
 * The claim is what the note sets out to show. The reasons are what it offers
 * for it — its sections, or sentences that give a reason ("because", "first",
 * "moreover"). Evidence is anything that points outside the writer's own
 * opinion: a link, a citation, a figure, a quotation. Objections are the
 * sentences that push back ("however", "critics argue").
 *
 * A reason with no evidence under it is drawn in red, because that is the
 * part of the argument a reader will poke at first. Nothing is judged true or
 * false; the map only shows the shape of the case being made.
 */

export type ArgumentRole = "claim" | "reason" | "evidence" | "objection";

export interface ArgumentPoint {
  role: ArgumentRole;
  text: string;
  /** For a reason named by its heading: the first thing said under it. */
  detail?: string;
  /** 1-based line in the note. */
  line: number;
  /** For evidence: the reason it backs, by index into `reasons`; -1 for the claim. */
  backs?: number;
  /** For a reply: the objection it answers, by index into `objections`. */
  answers?: number;
}

export interface ArgumentShape {
  claim: ArgumentPoint;
  reasons: ArgumentPoint[];
  evidence: ArgumentPoint[];
  objections: ArgumentPoint[];
  /** Replies to an objection, which are not further reasons for the claim. */
  replies: ArgumentPoint[];
}

export interface ArgumentStats {
  reasons: number;
  /** Reasons with no evidence under them. */
  weak: number;
  evidence: number;
  objections: number;
}

/**
 * A heading that *is* about objections, not one that mentions the word: under
 * "Smaller risk" somebody is giving a reason.
 */
const OBJECTION_HEADING =
  /^(?:(?:the|some|possible|potential|common|main|key|known|likely|remaining)\s+)*(?:objections?|counter[- ]?(?:arguments?|points?)|criticisms?|critiques?|(?:arguments?|the case) against|against|risks|limitations|concerns|downsides|drawbacks|caveats|rebuttals?)\b/i;
/** Parts of an essay that frame the argument rather than add a reason to it. */
const FRAME_HEADING =
  /^(?:introduction|intro|background|overview|conclusions?|concluding (?:remarks|thoughts)|summary|abstract)\s*:?$/i;
const SOURCES_HEADING =
  /^(?:references|bibliography|works cited|sources|notes|footnotes|further reading|flashcards)\s*:?$/i;
/** The writer saying outright what they are arguing. */
const THESIS =
  /\b(?:(?:central|main|core) (?:claim|argument|thesis)|(?:this|the) (?:essay|paper|article|chapter|note) (?:argues|claims|contends|shows)|I (?:argue|claim|contend|will argue)|my (?:claim|argument|thesis))\b/i;
/** Drawn from the argument, so not another part of it. */
const CONCLUSION = /^(?:therefore|thus|hence|in conclusion|to conclude|in short)\b/i;
const OBJECTION =
  /^(however|but|although|though|yet|nevertheless|nonetheless|on the other hand|critics|some argue|opponents|skeptics|sceptics|one objection|a counter)\b|\b(critics (?:say|argue|claim)|(?:some|many|others)(?: people| critics| scholars)? (?:say|claim|believe|think|argue|object|worry)|it could be argued|the counter-?argument)\b/i;
const REASON =
  /^(because|since|first(?:ly)?|second(?:ly)?|third(?:ly)?|finally|also|moreover|furthermore|in addition|additionally|another reason|the main reason|this is because)\b|\b(because|the reason is|which means)\b/i;
const EVIDENCE =
  /\[\d+(?:,\s*\d+)*\]|!\[[^\]]*\]\(|\[[^\]]+\]\([^)]+\)|\[\[[^\]]+\]\]|\[\^[^\]]+\]|\(\s*[\p{Lu}][\p{L}-]+(?: et al\.?)?,? \d{4}\s*\)|\b\d+(?:[.,]\d+)?\s?%|\b(?:19|20)\d{2}\b|\b\d{2,}\b|\b(according to|a study|studies|research|survey|data|found that|showed that|reported|measured|experiment|evidence)\b|https?:\/\//iu;
const either =
  (...patterns: RegExp[]) =>
  (text: string) =>
    patterns.some((pattern) => pattern.test(text));
const isObjectionHeading = either(OBJECTION_HEADING, FOREIGN_HEADING.objection);
const isFrameHeading = either(FRAME_HEADING, FOREIGN_HEADING.frame);
const isSourcesHeading = either(SOURCES_HEADING, FOREIGN_HEADING.sources);
const isThesis = either(THESIS, FOREIGN.thesis);
const isConclusion = either(CONCLUSION, FOREIGN.conclusion);
const isObjection = either(OBJECTION, FOREIGN.objection);
const isReason = either(REASON, FOREIGN.reason);
const isEvidence = either(EVIDENCE, FOREIGN.evidence);

/** A title that names a subject rather than claiming anything about it. */
const isShort = (text: string) =>
  /[\u3040-\u30ff\u4e00-\u9fff]/.test(text) ? text.length < 9 : text.split(/\s+/).length < 4;

const MAX_TEXT = 320;

/** `[^1]` and `[@smith2020]` mean something in the note and nothing on a card. */
const withoutMarks = (text: string) =>
  text.replace(/\s*\[\^[^\]]+\]/g, "").replace(/\s*\[@[^\]]+\]/g, "");

/** A picture says what it shows, or its file name; it used to leave an empty card. */
function namePictures(text: string): string {
  return text.replace(/!\[([^\]]*)\]\(([^)\s]*)[^)]*\)/g, (_match, alt: string, url: string) => {
    if (alt.trim()) return `Picture: ${alt.trim()}`;
    const file = /^data:/i.test(url) ? "" : (url.split(/[?#]/)[0]!.split("/").pop() ?? "");
    try {
      return file ? `Picture: ${decodeURIComponent(file)}` : "A picture";
    } catch {
      return `Picture: ${file}`;
    }
  });
}

function tidy(text: string): string {
  const plain = plainText(withoutMarks(namePictures(text)))
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > MAX_TEXT ? `${plain.slice(0, MAX_TEXT - 1).trimEnd()}…` : plain;
}

interface Line {
  text: string;
  line: number;
}

/** The note's prose, a line at a time, with front matter, code and tables left out. */
function proseLines(content: string): { title: string | null; lines: Line[] } {
  const raw = content.split("\n");
  let start = 0;
  let title: string | null = null;

  if (raw[0]?.trim() === "---") {
    const end = raw.findIndex((line, index) => index > 0 && /^(---|\.\.\.)\s*$/.test(line));
    if (end > 0) {
      const match = raw
        .slice(1, end)
        .map((line) => /^title:\s*["']?(.+?)["']?\s*$/.exec(line))
        .find(Boolean);
      if (match?.[1]) title = match[1];
      start = end + 1;
    }
  }

  const lines: Line[] = [];
  let fence = false;
  let footnote = false;
  for (let index = start; index < raw.length; index += 1) {
    const line = raw[index]!;
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      continue;
    }
    // A footnote's own text is the bibliography, not something said in the
    // essay. It runs on over the indented lines after it.
    if (/^\s{0,3}\[\^[^\]]+\]:/.test(line)) {
      footnote = true;
      continue;
    }
    if (footnote && /^(?: {2,}|\t)\S/.test(line)) continue;
    if (line.trim()) footnote = false;
    // A table row, a flashcard, or the `/command` being typed to make this map.
    if (fence || /^\s*\|/.test(line) || line.includes("::") || /^\s*\/\S*\s*$/.test(line)) {
      continue;
    }
    lines.push({ text: line, line: index + 1 });
  }
  return { title, lines };
}

/** A new sentence opens with a capital, where the script has capitals. */
const SENTENCE_END = /(?<=[.!?])\s+(?=[\p{Lu}\p{Lo}"“«¿¡\[(])|(?<=[।؟])\s+|(?<=[。！？])(?!$)/u;

/** Splits prose into sentences, keeping links and citations whole. */
function sentences(text: string): string[] {
  const found: string[] = [];
  for (const part of text.split(SENTENCE_END)) {
    const sentence = part.trim();
    if (!sentence) continue;
    // "It failed. [1]" is one sentence with its citation, not a second one
    // that says "1".
    if (found.length > 0 && !/\p{L}/u.test(plainText(sentence)) && !sentence.startsWith("![")) {
      found[found.length - 1] += ` ${sentence}`;
    } else {
      found.push(sentence);
    }
  }
  return found;
}

/** Reads the shape of the argument out of a note. */
export function readArgument(content: string, fallbackTitle = "This note"): ArgumentShape {
  const { title, lines } = proseLines(content);
  const reasons: ArgumentPoint[] = [];
  const evidence: ArgumentPoint[] = [];
  const objections: ArgumentPoint[] = [];
  const replies: ArgumentPoint[] = [];

  let claim: ArgumentPoint | null = null;
  let section: "reason" | "objection" | "sources" | null = null;
  let thesis: ArgumentPoint | null = null;
  let currentReason = -1;
  let h1: Line | null = null;
  let firstParagraph: Line | null = null;

  for (const entry of lines) {
    // A line that is only bold is a heading in all but name.
    const heading =
      /^\s*(#{1,6})\s+(.*)$/.exec(entry.text) ?? /^\s*(\*\*)([^*]+)\*\*:?\s*$/.exec(entry.text);
    if (heading) {
      const text = heading[2]!.trim();
      if (!tidy(text)) continue;
      // The first title is the claim; a note with several uses them as sections.
      if (heading[1] === "#" && !h1) {
        h1 = { text, line: entry.line };
        continue;
      }
      if (isObjectionHeading(text)) {
        section = "objection";
        currentReason = -1;
        continue;
      }
      if (isSourcesHeading(text) || isFrameHeading(text)) {
        section = isSourcesHeading(text) ? "sources" : null;
        currentReason = -1;
        continue;
      }
      // A section is a reason, named by its heading.
      section = "reason";
      reasons.push({ role: "reason", text: tidy(text), line: entry.line });
      currentReason = reasons.length - 1;
      continue;
    }

    if (section === "sources") continue;
    const body = entry.text
      .replace(/^\s*>\s?/, "")
      .replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, "")
      .trim();
    if (!body) continue;
    const quoted = /^\s*>/.test(entry.text);

    for (const sentence of sentences(body)) {
      const explicit = readLabel(sentence);
      const text = explicit?.rest ?? sentence;
      const label = explicit?.role;
      // Nothing left to show: a rule, stray marks.
      if (!/[\p{L}\p{N}]/u.test(tidy(text))) continue;

      if (label === "claim") {
        claim = { role: "claim", text: tidy(text), line: entry.line };
        continue;
      }
      if (label === "objection") {
        objections.push({ role: "objection", text: tidy(text), line: entry.line });
        continue;
      }
      if (label === "rebuttal") {
        // It answers the last objection; with none before it, it is a reason.
        if (objections.length > 0) {
          replies.push({
            role: "reason",
            text: tidy(text),
            line: entry.line,
            answers: objections.length - 1,
          });
          continue;
        }
        reasons.push({ role: "reason", text: tidy(text), line: entry.line });
        currentReason = reasons.length - 1;
        continue;
      }
      if (label === "reason") {
        reasons.push({ role: "reason", text: tidy(text), line: entry.line });
        currentReason = reasons.length - 1;
        continue;
      }
      if (!label && !quoted) {
        if (!thesis && isThesis(sentence)) {
          thesis = { role: "claim", text: tidy(text), line: entry.line };
          continue;
        }
        if (isConclusion(sentence)) continue;
        if (
          section === null &&
          isObjection(sentence) &&
          !/^(?:but|although|though|yet)\b/i.test(sentence)
        ) {
          objections.push({ role: "objection", text: tidy(text), line: entry.line });
          continue;
        }
      }
      if (label === "evidence" || quoted || isEvidence(sentence)) {
        if (section === "objection") {
          objections.push({ role: "objection", text: tidy(text), line: entry.line });
        } else {
          evidence.push({
            role: "evidence",
            text: tidy(text),
            line: entry.line,
            backs: currentReason,
          });
        }
        continue;
      }
      if (section === "objection" || isObjection(sentence)) {
        objections.push({ role: "objection", text: tidy(text), line: entry.line });
        continue;
      }
      if (section === null && isReason(sentence)) {
        reasons.push({ role: "reason", text: tidy(text), line: entry.line });
        currentReason = reasons.length - 1;
        continue;
      }
      const named = section === "reason" ? reasons[currentReason] : undefined;
      // Under a heading, the first thing said is what the heading means, and any
      // further "Because…" or "Second…" is more of the same reason.
      if (named && (!named.detail || isReason(sentence))) {
        named.detail = [named.detail, tidy(text)].filter(Boolean).join(" ");
        continue;
      }
      if (section === null && !firstParagraph) {
        firstParagraph = { text: sentence, line: entry.line };
      }
    }
  }

  claim ??= thesis;
  // "# Positioning" names the subject; the first sentence says what is claimed.
  const names = h1 !== null && isShort(tidy(h1.text)) && firstParagraph !== null;
  claim ??=
    h1 && !names
      ? { role: "claim", text: tidy(h1.text), line: h1.line }
      : firstParagraph
        ? { role: "claim", text: tidy(firstParagraph.text), line: firstParagraph.line }
        : { role: "claim", text: tidy(title ?? fallbackTitle), line: 1 };

  return { claim, reasons, evidence, objections, replies };
}

export function argumentStats(shape: ArgumentShape): ArgumentStats {
  const backed = new Set(shape.evidence.map((point) => point.backs));
  return {
    reasons: shape.reasons.length,
    weak: shape.reasons.filter((_reason, index) => !backed.has(index)).length,
    evidence: shape.evidence.length,
    objections: shape.objections.length,
  };
}

/**
 * Lays the argument out as a canvas. Card text is plain — a canvas card shows
 * its text as written — with the role on the first line.
 */
export function argumentCanvas(shape: ArgumentShape): Canvas {
  const nodes: CanvasNode[] = [];
  const edges: CanvasEdge[] = [];
  const freshId = () => newId({ nodes, edges });

  // Where cards go is the layout's business; it needs only what belongs to what.
  const add = (role: ArgumentRole, text: string, color: string): string => {
    const id = freshId();
    nodes.push({
      id,
      type: "text",
      text: argumentCardText(role, text),
      x: 0,
      y: 0,
      width: 320,
      height: 100,
      color,
    });
    return id;
  };
  const link = (from: string, to: string, label: string, color?: string) => {
    edges.push({
      id: freshId(),
      fromNode: from,
      toNode: to,
      toEnd: "arrow",
      label,
      ...(color ? { color } : {}),
    });
  };

  const claimId = add("claim", shape.claim.text, ARGUMENT_COLORS.claim);
  const reasonIds = shape.reasons.map((reason) => {
    const id = add(
      "reason",
      reason.detail ? `${reason.text}\n${reason.detail}` : reason.text,
      ARGUMENT_COLORS.supported,
    );
    link(id, claimId, "supports");
    return id;
  });
  for (const point of shape.evidence) {
    const id = add("evidence", point.text, ARGUMENT_COLORS.evidence);
    link(id, reasonIds[point.backs ?? -1] ?? claimId, "evidence");
  }
  const objectionIds = shape.objections.map((point) => {
    const id = add("objection", point.text, ARGUMENT_COLORS.objection);
    link(id, claimId, "objects", ARGUMENT_COLORS.objection);
    return id;
  });
  for (const point of shape.replies) {
    const id = add("reason", point.text, ARGUMENT_COLORS.supported);
    link(id, objectionIds[point.answers!]!, "answers");
  }

  return layoutArgument({ ...emptyCanvas(), nodes, edges });
}

/** The map of a note's argument, ready to go into it, and what to say about it. */
export function mapArgument(content: string, title: string): { markdown: string; notice: string } {
  // The "/argument" that asked for the map can still be in the text it is read
  // from, and was once drawn as a reason.
  const shape = readArgument(content.replace(/^\/[a-z]+(?: [a-z]+){0,3}[ \t]*$/gim, ""), title);
  const stats = argumentStats(shape);
  const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const notice =
    stats.reasons === 0
      ? "No reasons found to map. Give each reason its own ## heading, or start sentences with “Because”, “First”, “Moreover” — then map it again."
      : `Mapped ${count(stats.reasons, "reason")}, ${count(stats.evidence, "piece")} of evidence and ${count(stats.objections, "objection")}.${
          stats.weak > 0
            ? ` ${count(stats.weak, "reason has", "reasons have")} no evidence yet, shown in red.`
            : ""
        }`;
  return { markdown: noteMapMarkdown(argumentCanvas(shape)), notice };
}
