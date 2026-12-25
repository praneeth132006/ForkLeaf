/**
 * Where sentences begin and end, in any language the browser knows.
 *
 * A full stop does not always end one: "10 a.m.", "Dr. Osei", "Fig. 3", "3.5".
 * The platform's own segmenter knows most of that, and knows 。 and । too; the
 * few abbreviations it splits after are put back together here.
 */

const TITLES =
  /(?:^|[\s("“])(?:Dr|Mr|Mrs|Ms|Mx|Prof|St|Sr|Jr|vs|cf|al|Fig|Figs|Eq|No|Nos|Vol|pp?|ch|approx|e\.g|i\.e|\p{Lu})\.\s*$/u;

export interface SentenceSpan {
  start: number;
  end: number;
}

let segmenter: Intl.Segmenter | null | undefined;

function rawSpans(text: string): SentenceSpan[] {
  if (segmenter === undefined) {
    segmenter =
      typeof Intl !== "undefined" && "Segmenter" in Intl
        ? new Intl.Segmenter(undefined, { granularity: "sentence" })
        : null;
  }
  if (segmenter) {
    return [...segmenter.segment(text)].map(({ index, segment }) => ({
      start: index,
      end: index + segment.length,
    }));
  }
  const spans: SentenceSpan[] = [];
  let start = 0;
  for (const match of text.matchAll(/[.!?]["”’)\]]*\s+(?=["“(\p{Lu}\p{N}])|[。！？।\n]+/gu)) {
    const end = match.index + match[0].length;
    spans.push({ start, end });
    start = end;
  }
  if (start < text.length) spans.push({ start, end: text.length });
  return spans;
}

/** Each sentence's place in the text, without the space around it. */
export function sentenceSpans(text: string): SentenceSpan[] {
  const joined: SentenceSpan[] = [];
  for (const span of rawSpans(text)) {
    const last = joined.at(-1);
    if (last) {
      const before = text.slice(last.start, last.end);
      if (!/\n\s*$/.test(before) && TITLES.test(before)) {
        last.end = span.end;
        continue;
      }
    }
    joined.push({ ...span });
  }
  return joined.flatMap(({ start, end }) => {
    const raw = text.slice(start, end);
    const trimmed = raw.trim();
    if (!trimmed) return [];
    const from = start + raw.length - raw.trimStart().length;
    return [{ start: from, end: from + trimmed.length }];
  });
}

export function splitSentences(text: string): string[] {
  return sentenceSpans(text).map(({ start, end }) => text.slice(start, end));
}
