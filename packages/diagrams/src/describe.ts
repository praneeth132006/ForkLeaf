import { mermaidToGraph } from "./graph-model";
import { mermaidToSequence } from "./sequence-model";
import { detectKind, type DiagramKind } from "./templates";

/** A diagram in words, for whoever is not looking at it. */
export interface DiagramDescription {
  /** One sentence: what kind of diagram, and what is in it. */
  summary: string;
  /** What it says, step by step. Empty when the diagram has no steps to tell. */
  lines: string[];
}

const NAMES: Record<DiagramKind, string> = {
  flowchart: "Flowchart",
  sequence: "Sequence diagram",
  class: "Class diagram",
  state: "State diagram",
  er: "Entity diagram",
  gantt: "Gantt chart",
  mindmap: "Mind map",
  pie: "Pie chart",
  journey: "User journey",
  timeline: "Timeline",
  gitgraph: "Git graph",
  quadrant: "Quadrant chart",
};

/** A label as it is read: no markup, on one line. */
const plain = (text: string) =>
  text
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]/g, "$1")
    .split("\n")[0]!
    .replace(/\s+/g, " ")
    .trim();

/** "A, B, C and 4 more" */
function list(items: string[]): string {
  const shown = items.slice(0, 6);
  if (items.length > shown.length) {
    return `${shown.join(", ")} and ${items.length - shown.length} more`;
  }
  return shown.length < 2 ? shown.join("") : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
}

const many = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;

export function describeDiagram(code: string): DiagramDescription {
  const kind = detectKind(code);
  const name = kind ? NAMES[kind] : "Diagram";
  const title = /^\s*(?:accTitle\s*:|title:?)\s+(.+)$/m.exec(code)?.[1]?.trim();
  const start = title ? `${name}, “${title}”` : name;

  const sequence = kind === "sequence" ? mermaidToSequence(code) : null;
  if (sequence && sequence.participants.length > 0) {
    const label = new Map(sequence.participants.map((one) => [one.id, plain(one.label)]));
    return {
      summary: `${start} between ${list([...label.values()])}, ${many(sequence.messages.length, "message")}`,
      lines: sequence.messages.map(
        (message) =>
          `${label.get(message.from) ?? message.from} to ${label.get(message.to) ?? message.to}: ${plain(message.label)}`,
      ),
    };
  }

  const graph = kind === "sequence" ? null : mermaidToGraph(code);
  if (graph && graph.nodes.length > 0) {
    const label = new Map(
      graph.nodes.map((node) => [
        node.id,
        node.shape === "start"
          ? "Start"
          : node.shape === "end"
            ? "End"
            : plain(node.label) || node.id,
      ]),
    );
    const joined = new Set(graph.edges.flatMap((edge) => [edge.from, edge.to]));
    return {
      summary: `${start} with ${many(graph.nodes.length, "box").replace("boxs", "boxes")}: ${list([...label.values()])}`,
      lines: [
        ...graph.edges.map((edge) => {
          const how = edge.label ? ` (${plain(edge.label)})` : "";
          return `${label.get(edge.from) ?? edge.from} → ${label.get(edge.to) ?? edge.to}${how}`;
        }),
        ...graph.nodes.filter((node) => !joined.has(node.id)).map((node) => label.get(node.id)!),
      ],
    };
  }

  // Charts have no boxes; their own lines are already close to plain words.
  const lines = code
    .split("\n")
    .slice(1)
    .map((line) => line.trim())
    .filter(
      (line) => line && !/^(%%|title\b|dateFormat|axisFormat|accTitle|accDescr|---)/.test(line),
    )
    .map((line) => line.replace(/^section\s+/, "").replace(/"/g, ""));
  return { summary: lines.length ? `${start}, ${many(lines.length, "line")}` : start, lines };
}

/** Gives a drawn diagram its description, so it is not an unnamed picture. */
export function labelSvg(svg: string, code: string): string {
  const text = describeDiagram(code)
    .summary.replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
  return svg.replace(/<svg\b([^>]*)>/, (_whole, attributes: string) => {
    const rest = attributes.replace(/\s(?:role|aria-[a-z]+)="[^"]*"/g, "");
    return `<svg${rest} role="img" aria-label="${text}">`;
  });
}
