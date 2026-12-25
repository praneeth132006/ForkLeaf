/** Every ticked box open again, for a list used more than once. */
export function untickAll(content: string): { content: string; count: number } {
  return changeBoxes(content, (line) => line.replace(/\[[xX]\]/, "[ ]"));
}

/** The list without what is already ticked. */
export function dropTicked(content: string): { content: string; count: number } {
  return changeBoxes(content, () => null);
}

const TICKED = /^\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[[xX]\]\s/;
const FENCE = /^\s*(?:>\s*)*(`{3,}|~{3,})/;

function changeBoxes(
  content: string,
  change: (line: string) => string | null,
): { content: string; count: number } {
  let fence: string | null = null;
  let count = 0;
  const lines = content.split("\n").flatMap((line) => {
    const mark = FENCE.exec(line)?.[1];
    if (mark && (fence === null || mark.startsWith(fence))) {
      fence = fence === null ? mark : null;
      return [line];
    }
    if (fence !== null || !TICKED.test(line)) return [line];
    count += 1;
    const next = change(line);
    return next === null ? [] : [next];
  });
  return { content: lines.join("\n"), count };
}
