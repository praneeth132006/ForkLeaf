import { splitSentences } from "@forkleaf/markdown-engine";
import { terms } from "@/lib/ask";
import { plainText } from "@/lib/mind";
import { isShortWord, wordsOf } from "@/lib/words";

/**
 * Explain it back: what a written recollection of a note got, and what it left out.
 *
 * Recalling something from memory fixes it far better than reading it again,
 * but only if you find out what you forgot. So the note is split into
 * sentences, each sentence into the words that carry its meaning, and every
 * sentence is marked by how many of those words the recollection used —
 * stemmed, so "shipped" counts for "shipping", and with the missing words
 * named. Sentences in the recollection that nothing in the note backs are
 * marked too: a confident, wrong memory is the one most worth catching.
 *
 * Deliberately a word match, not a judge of meaning. It runs on the device,
 * instantly, and says exactly why a sentence counts as missed.
 */

export type RecallStatus = "remembered" | "partly" | "missed";

export interface RecallSentence {
  text: string;
  status: RecallStatus;
  /** The note's own words for what was left out, in the order they appear. */
  missing: string[];
}

export interface AttemptSentence {
  text: string;
  /** False when little of it is in the note — worth checking. */
  inNote: boolean;
  /** Figures in it that the note does not have, and what it has instead. */
  wrong?: { said: string[]; noteSays: string[] };
}

export interface RecallReport {
  /** Share of the note's key words that came back, 0–100. */
  score: number;
  remembered: number;
  partly: number;
  missed: number;
  sentences: RecallSentence[];
  attempt: AttemptSentence[];
}

const REMEMBERED = 0.6;
const PARTLY = 0.3;
const IN_NOTE = 0.5;
const FENCE = /^\s*(```|~~~)/;

const split = splitSentences;

const FIGURE = /(?<![\p{L}\p{N}])\d[\d,]*(?:\.\d+)?%?/gu;
/** The figures in a text, "1,200" and "1200" alike. */
const figuresIn = (text: string) =>
  (text.match(FIGURE) ?? []).map((figure) => figure.replace(/,/g, ""));

/**
 * The sentences of a note, as a person reads them.
 *
 * Headings are left out — the title and section names are what the reader was
 * handed, not what they recalled — and so are code, tables and pictures. A
 * flashcard line reads as its question and answer.
 */
export function sentencesOf(markdown: string): string[] {
  const blocks: string[] = [];
  let buffer: string[] = [];
  let fence = false;
  const flush = () => {
    if (buffer.length > 0) blocks.push(buffer.join(" "));
    buffer = [];
  };

  // Formulas are looked at, not recalled in words.
  const words = markdown
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/(?<![\\$\w])\$(?=\S)[^$\n]*?\S?\$(?!\d)/g, " ");
  for (const raw of words.split("\n")) {
    if (FENCE.test(raw)) {
      fence = !fence;
      flush();
      continue;
    }
    if (fence) continue;
    const line = raw.trim();
    if (!line || /^#{1,6}\s/.test(line) || line.startsWith("|") || /^!\[/.test(line)) {
      flush();
      continue;
    }
    // Something to do is not something to remember.
    if (/^(?:[-*+]|\d+[.)])\s+\[[ xX]\]\s/.test(line)) {
      flush();
      continue;
    }
    // A list item or a card is a thought of its own.
    if (/^([-*+]|\d+[.)])\s/.test(line) || /\s:{2,3}\s/.test(line)) {
      flush();
      blocks.push(line.replace(/\s:{2,3}\s/, " — "));
      continue;
    }
    buffer.push(line);
  }
  flush();

  return blocks.flatMap((block) => split(plainText(block)));
}

/**
 * Words that join a sentence together rather than say what it is about. The
 * search stoplist keeps some of them, because a question can hinge on one; a
 * recollection that leaves out "through" has not forgotten anything.
 */
const CONNECTIVE = new Set(
  (
    "through throughout across along among around between during without within into onto upon " +
    "each every other another such like many much well only even still yet however therefore thus " +
    "because since although though unless until whether both either neither per via way"
  ).split(" "),
);

/** The meaning-carrying words of a sentence, stemmed, each once. */
const keyTerms = (text: string) => [
  ...new Set(terms(text).filter((term) => !isShortWord(term) && !CONNECTIVE.has(term))),
];

/** True when a term is in the set, or shares a long stem with one that is. */
function recalled(term: string, known: ReadonlySet<string>): boolean {
  if (known.has(term)) return true;
  if (term.length < 6) return false;
  const root = term.slice(0, 6);
  for (const other of known) if (other.length >= 6 && other.startsWith(root)) return true;
  return false;
}

export function compareRecall(note: string, attempt: string): RecallReport {
  const recalledTerms = new Set(keyTerms(attempt));
  const saidFigures = new Set(figuresIn(attempt));
  const noteFigures = new Set<string>();
  const facts: { terms: string[]; figures: string[] }[] = [];
  const noteTerms = new Set<string>();

  const sentences: RecallSentence[] = [];
  for (const text of sentencesOf(note)) {
    const key = keyTerms(text);
    if (key.length === 0) continue;
    key.forEach((term) => noteTerms.add(term));

    const got = key.filter((term) => recalled(term, recalledTerms)).length;
    const share = got / key.length;
    const figures = figuresIn(text);
    figures.forEach((figure) => noteFigures.add(figure));
    if (figures.length > 0) facts.push({ terms: key, figures });
    // A sentence about 34 has not been remembered by somebody who said 100.
    const figureLost = figures.some((figure) => !saidFigures.has(figure));
    const missing: string[] = [];
    for (const word of wordsOf(text)) {
      const [term] = terms(word);
      // `key` leaves out what is common in the sentence's own language.
      if (!term || !key.includes(term) || recalled(term, recalledTerms)) continue;
      const lower = word.toLowerCase();
      if (!missing.includes(lower)) missing.push(lower);
    }
    sentences.push({
      text,
      status:
        share >= REMEMBERED
          ? figureLost
            ? "partly"
            : "remembered"
          : share >= PARTLY
            ? "partly"
            : "missed",
      missing,
    });
  }

  const recalledCount = [...noteTerms].filter((term) => recalled(term, recalledTerms)).length;
  const attemptSentences = split(attempt.replace(/\s*\n+\s*/g, " ").trim()).map((text) => {
    const key = keyTerms(text);
    if (key.length === 0) return { text, inNote: true };
    const found = key.filter((term) => recalled(term, noteTerms)).length;
    const said = figuresIn(text).filter((figure) => !noteFigures.has(figure));
    const about = new Set(key);
    const nearest = facts
      .map((fact) => ({ fact, shared: fact.terms.filter((term) => about.has(term)).length }))
      .sort((a, b) => b.shared - a.shared)[0];
    return {
      text,
      inNote: found / key.length >= IN_NOTE && said.length === 0,
      ...(said.length > 0 && nearest && nearest.shared > 0
        ? { wrong: { said, noteSays: nearest.fact.figures } }
        : {}),
    };
  });

  return {
    score: noteTerms.size === 0 ? 0 : Math.round((100 * recalledCount) / noteTerms.size),
    remembered: sentences.filter((sentence) => sentence.status === "remembered").length,
    partly: sentences.filter((sentence) => sentence.status === "partly").length,
    missed: sentences.filter((sentence) => sentence.status === "missed").length,
    sentences,
    attempt: attemptSentences,
  };
}
