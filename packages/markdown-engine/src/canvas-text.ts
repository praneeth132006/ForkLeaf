import { readArgumentBoard, type ArgumentCard } from "./argument-board";
import { parseCanvas, type Canvas } from "./canvas";

/**
 * A canvas block written out in words, for places a board cannot be drawn.
 *
 * A ```canvas block holds JSON. Exported, a page of coordinates stood where the
 * argument map had been; counted, it doubled the length of the essay.
 */

const CANVAS_FENCE = /^(`{3,}|~{3,})canvas[ \t]*\n([\s\S]*?)^\1[`~]*[ \t]*(?:\n|$)/gm;

/** One line that markdown shows exactly as it was typed on the card. */
const plain = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\\`*_[\]<>|$~=]/g, "\\$&");

function canvasToMarkdown(canvas: Canvas): string {
  const board = readArgumentBoard(canvas);
  if (!board) {
    return canvas.nodes
      .map((node) => {
        if (node.type === "text") return plain(node.text);
        if (node.type === "file") return plain(node.file.split("/").pop() ?? node.file);
        if (node.type === "link") return `<${node.url}>`;
        return plain(node.label ?? "");
      })
      .filter(Boolean)
      .map((line) => `- ${line}`)
      .join("\n");
  }

  const lines = [`**Claim:** ${plain(board.claim.text)}`, ""];
  const evidence = (card: ArgumentCard, indent: string) =>
    card.evidence.forEach((each) => lines.push(`${indent}- Evidence: ${plain(each.text)}`));
  for (const card of board.reasons) {
    lines.push(`- **Reason:** ${plain(card.text)}`);
    evidence(card, "  ");
  }
  evidence(board.claim, "");
  for (const card of board.objections) {
    lines.push(`- **Objection:** ${plain(card.text)}`);
    evidence(card, "  ");
    for (const answer of card.answers ?? []) {
      lines.push(`  - **Answer:** ${plain(answer.text)}`);
      evidence(answer, "    ");
    }
  }
  for (const card of [...board.loose, ...board.others]) lines.push(`- ${plain(card.text)}`);
  return lines.join("\n");
}

/** The note with every canvas block replaced by what its cards say. */
export function writeOutCanvases(markdown: string): string {
  return markdown.replace(CANVAS_FENCE, (whole, _fence: string, json: string) => {
    const { canvas, problem } = parseCanvas(json);
    return problem ? whole : `\n${canvasToMarkdown(canvas)}\n\n`;
  });
}

/** The note without its canvas blocks, for counting the words somebody wrote. */
export function withoutCanvases(markdown: string): string {
  return markdown.includes("canvas") ? markdown.replace(CANVAS_FENCE, "\n") : markdown;
}
