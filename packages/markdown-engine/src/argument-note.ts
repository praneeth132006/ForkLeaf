import type { ArgumentBoard, ArgumentCard } from "./argument-board";

/**
 * An argument map held against the note it was drawn from.
 *
 * The map is made once and the essay goes on being written, so the two drift
 * apart. This says which cards no longer match the note's words, where each of
 * the others is, and which sentences the map says nothing about.
 */

export interface NoteLine {
  text: string;
  heading?: boolean;
}

export interface ArgumentCheck {
  /** For each card found in the note: the index of its line. */
  found: Map<string, number>;
  /** Cards whose words are not in the note. */
  missing: string[];
  /** Sentences no card holds. */
  unmapped: string[];
}

const SOURCES =
  /^(?:references|bibliography|works cited|sources|notes|footnotes|further reading|flashcards)\s*:?$/i;

/** Letters and digits only, so marks, quotes and spacing make no difference. */
const bare = (text: string) =>
  text
    .replace(/\[\^[^\]]+\]|\[@[^\]]+\]/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");

/** Past any footnote mark, and with no space needed where a language uses none. */
const SENTENCE_END = /(?<=[.!?…](?:\[\^[^\]]+\])*)\s+|(?<=[。！？])/u;
/** "Reason: …", as a line can be labelled in the note. */
const LABEL = /^\s*[\p{L}-]+\s*[:：]\s*/u;

/** A sentence short enough to be "Yes." is not a part of the argument left out. */
const SHORT = 15;

export function checkArgument(board: ArgumentBoard, note: readonly NoteLine[]): ArgumentCheck {
  const cards: ArgumentCard[] = [];
  const take = (card: ArgumentCard) => {
    cards.push(card, ...card.evidence);
    card.answers?.forEach(take);
  };
  [board.claim, ...board.reasons, ...board.objections].forEach(take);
  cards.push(...board.loose, ...board.others);

  const lines = note.map((line) => bare(line.text));
  const found = new Map<string, number>();
  const missing: string[] = [];
  const said: string[] = [];
  const cut: string[] = [];
  for (const card of cards) {
    // A card made from a picture is named by us, not by the note.
    if (!card.text || /^(?:Picture: |A picture$)/.test(card.text)) continue;
    // A long card is cut with "…", and what comes before it is still the note's.
    const parts = card.text.split("\n").map(bare).filter(Boolean);
    said.push(...parts);
    if (card.text.endsWith("…")) cut.push(parts.at(-1)!);
    if (!parts[0]) continue;
    const at = lines.findIndex((line) => line.includes(parts[0]!));
    if (at >= 0) found.set(card.id, at);
    else missing.push(card.id);
  }

  const unmapped: string[] = [];
  let sources = false;
  for (const line of note) {
    if (line.heading) {
      sources = SOURCES.test(line.text.trim());
      continue;
    }
    if (sources || line.text.includes("::")) continue;
    for (const part of line.text.split(SENTENCE_END)) {
      const words = bare(part);
      if (words.length < SHORT) continue;
      const unlabelled = bare(part.replace(LABEL, ""));
      const held =
        said.some((each) => each.includes(words) || (unlabelled && each.includes(unlabelled))) ||
        cut.some((each) => each && words.includes(each));
      if (!held) unmapped.push(part.trim());
    }
  }
  return { found, missing, unmapped };
}
