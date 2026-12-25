import type { Node as ProseNode } from "@tiptap/pm/model";
import type { NoteLine } from "@forkleaf/markdown-engine";

export interface PlacedLine extends NoteLine {
  from: number;
  to: number;
}

/** The note's prose a line at a time, with where each line is. No code, no tables. */
export function noteLines(doc: ProseNode): PlacedLine[] {
  const lines: PlacedLine[] = [];
  doc.descendants((node, pos) => {
    if (node.type.spec.code || node.type.name === "table") return false;
    if (!node.isTextblock) return true;
    const heading = node.type.name === "heading";
    let start = pos + 1;
    let text = "";
    const end = (at: number) => {
      if (text.trim()) lines.push({ text, from: start, to: at, ...(heading ? { heading } : {}) });
      text = "";
    };
    node.forEach((child, offset) => {
      const at = pos + 1 + offset;
      if (child.type.name === "hardBreak") {
        end(at);
        start = at + child.nodeSize;
      } else {
        text += child.isText ? child.text! : child.textContent;
      }
    });
    end(pos + 1 + node.content.size);
    return false;
  });
  return lines;
}
