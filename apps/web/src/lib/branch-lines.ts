/** The colours the branches are drawn in, taken in turn. */
const LINES = [
  "var(--fl-line-a)",
  "var(--fl-line-b)",
  "var(--fl-line-c)",
  "var(--fl-line-d)",
] as const;

export function branchLine(index: number): string {
  return LINES[index % LINES.length]!;
}
