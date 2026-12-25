/**
 * Flashcards that hide part of a picture: the bones of a hand, a map, a cell.
 *
 * Written as a code block under the picture, one hidden part to a line:
 *
 *     ```labels
 *     ![Heart](./assets/heart.png)
 *     Aorta | 40 12 15 8
 *     ```
 *
 * The numbers are how far the box is from the left and the top, then its width
 * and height, each in percent of the picture, so it fits at any size and still
 * reads as something on github.com.
 */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface HiddenPart extends Box {
  label: string;
}

export interface PictureLabels {
  alt: string;
  src: string;
  parts: HiddenPart[];
  /** 0-based line of the opening fence. */
  line: number;
}

const BLOCK = /^```labels[ \t]*\n([\s\S]*?)\n?^```[ \t]*$/gm;
const PICTURE = /!\[([^\]\n]*)\]\(\s*(?:<([^>\n]+)>|([^)\s]+))[^)\n]*\)/;
const PART = /^\s*(.+?)\s*\|\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*$/;

const round = (value: number) => Math.round(value * 10) / 10;

/** A box kept inside the picture, and large enough to see. */
export function withinPicture(box: Box): Box {
  const width = Math.min(100, Math.max(1, box.width));
  const height = Math.min(100, Math.max(1, box.height));
  return {
    left: round(Math.min(100 - width, Math.max(0, box.left))),
    top: round(Math.min(100 - height, Math.max(0, box.top))),
    width: round(width),
    height: round(height),
  };
}

/** Every labelled picture in a note. */
export function readPictureLabels(content: string): PictureLabels[] {
  return [...content.matchAll(BLOCK)].flatMap((block) => {
    const picture = PICTURE.exec(block[1]!);
    if (!picture) return [];
    const parts = block[1]!.split("\n").flatMap((line) => {
      const found = PART.exec(line);
      if (!found) return [];
      const [left, top, width, height] = found.slice(2).map(Number) as [
        number,
        number,
        number,
        number,
      ];
      if (![left, top, width, height].every(Number.isFinite)) return [];
      return [{ label: found[1]!, ...withinPicture({ left, top, width, height }) }];
    });
    return [
      {
        alt: picture[1]!,
        src: picture[2] ?? picture[3]!,
        parts,
        line: content.slice(0, block.index).split("\n").length - 1,
      },
    ];
  });
}

/** The pictures of a note that parts can be hidden on, each once. */
export function picturesIn(content: string): { alt: string; src: string }[] {
  const seen = new Map<string, { alt: string; src: string }>();
  const text = content.replace(/^(```|~~~)[\s\S]*?^\1[ \t]*$/gm, "");
  for (const found of text.matchAll(new RegExp(PICTURE, "g"))) {
    const src = found[2] ?? found[3]!;
    if (!seen.has(src)) seen.set(src, { alt: found[1]!, src });
  }
  return [...seen.values()];
}

/** The note with a picture's hidden parts written, changed or, with none, removed. */
export function withPictureLabels(
  content: string,
  picture: { alt: string; src: string },
  parts: readonly HiddenPart[],
): string {
  const address = /[\s()]/.test(picture.src) ? `<${picture.src}>` : picture.src;
  const block = [
    "```labels",
    `![${picture.alt}](${address})`,
    ...parts.map((part) => {
      const label = part.label.replace(/[|\n]/g, " ").trim();
      return `${label} | ${part.left} ${part.top} ${part.width} ${part.height}`;
    }),
    "```",
  ].join("\n");

  for (const found of content.matchAll(BLOCK)) {
    const held = PICTURE.exec(found[1]!);
    if ((held?.[2] ?? held?.[3]) !== picture.src) continue;
    const before = content.slice(0, found.index);
    const after = content.slice(found.index + found[0].length);
    return parts.length > 0
      ? before + block + after
      : before.replace(/\n+$/, "\n") + after.replace(/^\n/, "");
  }
  if (parts.length === 0) return content;

  // Under the paragraph the picture is in.
  const lines = content.split("\n");
  let fence: string | null = null;
  const at = lines.findIndex((line) => {
    const mark = /^\s*(```|~~~)/.exec(line)?.[1];
    if (mark) fence = fence === null ? mark : fence === mark ? null : fence;
    return fence === null && !mark && line.includes(picture.src);
  });
  let end = at === -1 ? lines.length : at + 1;
  while (end < lines.length && lines[end]!.trim()) end += 1;
  const head = lines.slice(0, end).join("\n").replace(/\n+$/, "");
  const tail = lines.slice(end).join("\n").replace(/^\n+/, "");
  return `${head}\n\n${block}\n${tail ? `\n${tail}` : ""}`;
}
