import { extractOutline, slugifyFilename } from "@forkleaf/markdown-engine";

export interface SplitNote {
  /** What stays in the first note: its opening, and each heading with a link. */
  content: string;
  parts: { path: string; content: string }[];
}

/**
 * One note per section, beside the note they came from.
 *
 * Splits at the highest level of heading used more than once. The headings
 * stay behind, so a link to `[[note#Heading]]` still finds its place.
 * Null when there are not two sections to part.
 */
export function splitNote(
  content: string,
  path: string,
  taken: readonly string[],
): SplitNote | null {
  const outline = extractOutline(content);
  const depth = [1, 2, 3].find(
    (level) => outline.filter((heading) => heading.depth === level).length > 1,
  );
  if (!depth) return null;
  const heads = outline.filter((heading) => heading.depth <= depth);
  const lines = content.split("\n");
  const folder = path.split("/").slice(0, -1).join("/");
  const used = new Set(taken.map((name) => name.toLowerCase()));
  const notes = footnotes(content);

  const parts: SplitNote["parts"] = [];
  const kept = lines.slice(0, heads[0]!.line - 1);
  heads.forEach((head, index) => {
    const end = (heads[index + 1]?.line ?? lines.length + 1) - 1;
    const section = lines.slice(head.line - 1, end);
    const body = section
      .slice(1)
      .join("\n")
      .replace(/^(=+|-+)[ \t]*(\n|$)/, "")
      .trim();
    // A title over the sections, or a heading with nothing under it, stays.
    if (head.depth < depth || !body) {
      kept.push(...section);
      return;
    }
    const base = slugifyFilename(head.text);
    let name = base;
    const at = (candidate: string) => `${folder ? `${folder}/` : ""}${candidate}.md`;
    for (let number = 2; used.has(at(name).toLowerCase()); number++) name = `${base}-${number}`;
    used.add(at(name).toLowerCase());

    const borrowed = [...notes]
      .filter(([id, text]) => body.includes(`[^${id}]`) && !body.includes(text))
      .map(([, text]) => text);
    parts.push({
      path: at(name),
      content: [`# ${head.text}`, body, ...borrowed].join("\n\n") + "\n",
    });
    kept.push(
      `${"#".repeat(head.depth)} ${head.text}`,
      "",
      `[[${at(name).replace(/\.md$/, "")}]]`,
      "",
    );
  });
  if (parts.length < 2) return null;

  // Footnotes written at the very end sat in the last section; one the
  // opening uses has to stay with it.
  let rest = kept.join("\n").trimEnd();
  for (const [id, text] of notes) {
    if (rest.includes(`[^${id}]`) && !rest.includes(text)) rest += `\n\n${text}`;
  }
  return { content: `${rest}\n`, parts };
}

/** Each footnote's own text, with the indented lines that belong to it. */
function footnotes(content: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const match of content.matchAll(/^\[\^([^\]\s]+)\]:.*(?:\n[ \t]+\S.*)*/gm))
    found.set(match[1]!, match[0]);
  return found;
}
