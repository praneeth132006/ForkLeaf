/**
 * A note as slides.
 *
 * Nothing about the note changes to present it. A slide ends where the writer
 * already put a break: a `---` line, the spelling every markdown slide tool
 * reads (Marp, reveal.js, Obsidian's own). A note with no `---` is split at
 * its second-level headings instead, so an ordinary note with sections
 * presents as one slide per section, with anything above the first section —
 * the title, an introduction — as the opening slide.
 *
 * A `---` or heading inside a fenced block is code and splits nothing.
 */

const FENCE = /^\s*(```|~~~)/;
const RULE = /^\s{0,3}(-\s*){3,}\s*$/;
const SECTION = /^##\s+\S/;

export function splitSlides(markdown: string): string[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");

  let fence: string | null = null;
  const inCode = lines.map((line) => {
    const open = FENCE.exec(line);
    if (fence === null) {
      if (open) fence = open[1]!;
      return open !== null;
    }
    if (open && open[1] === fence) fence = null;
    return true;
  });

  const rules = lines.some((line, i) => !inCode[i] && RULE.test(line));

  const slides: string[][] = [[]];
  lines.forEach((line, i) => {
    if (!inCode[i] && rules && RULE.test(line)) {
      slides.push([]);
      return;
    }
    if (!inCode[i] && !rules && SECTION.test(line) && slides[slides.length - 1]!.some(Boolean)) {
      slides.push([]);
    }
    slides[slides.length - 1]!.push(line);
  });

  return withFootnotes(slides.map((slide) => slide.join("\n").trim()));
}

const NOTE_DEFINITION = /^\[\^([^\]\s]+)\]:/;

/**
 * Each footnote on the slide that refers to it. They are written at the end of
 * a note, which left them all on the last slide and none where they are needed.
 */
function withFootnotes(slides: readonly string[]): string[] {
  const definitions = new Map<string, string>();
  const bodies = slides.map((slide) => {
    const kept: string[] = [];
    let open: string | null = null;
    let fence = false;
    for (const line of slide.split("\n")) {
      if (FENCE.test(line)) fence = !fence;
      const label = fence ? undefined : NOTE_DEFINITION.exec(line)?.[1];
      if (label) {
        open = label;
        definitions.set(label, line);
      } else if (open && /^(?: {2,}|\t)\S/.test(line)) {
        definitions.set(open, `${definitions.get(open)}\n${line}`);
      } else {
        open = null;
        kept.push(line);
      }
    }
    return kept.join("\n").trim();
  });
  return bodies.filter(Boolean).map((body) => {
    const used = [...definitions].filter(([label]) => body.includes(`[^${label}]`));
    return used.length > 0 ? `${body}\n\n${used.map(([, text]) => text).join("\n")}` : body;
  });
}
