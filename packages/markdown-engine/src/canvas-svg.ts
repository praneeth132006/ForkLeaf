import { argumentRole, argumentText } from "./argument-board";
import {
  anchor,
  bounds,
  colorOf,
  edgePath,
  sideFacing,
  type Canvas,
  type CanvasNode,
} from "./canvas";

/**
 * A canvas as a picture that stands on its own: for a slide, a message, or a
 * page of a thesis. Always on white, whatever theme it was drawn in.
 */

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (each) => `&#${each.charCodeAt(0)};`).replace(/[^\P{Cc}\n]/gu, " ");

/** Roughly how wide a letter is, in ems. A square script takes twice the room. */
const wide = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]/;
const measure = (text: string, size: number) =>
  [...text].reduce(
    (sum, each) => sum + (wide.test(each) ? 1 : /[A-Z@%WMm]/.test(each) ? 0.72 : 0.52),
    0,
  ) * size;

/** Text broken to fit a width, a long word broken too. */
export function wrapText(text: string, width: number, size: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    // A script with no spaces breaks between any two characters.
    for (const word of paragraph.match(/\s+|[^\s\u2e80-\ua4cf\uac00-\ud7a3]+|./gu) ?? []) {
      if (measure(line + word.trimEnd(), size) <= width) {
        line += word;
        continue;
      }
      if (line.trim()) lines.push(line.trimEnd());
      line = word.trimStart();
      while (measure(line, size) > width) {
        let cut = [...line].length - 1;
        while (cut > 1 && measure([...line].slice(0, cut).join(""), size) > width) cut -= 1;
        lines.push([...line].slice(0, cut).join(""));
        line = [...line].slice(cut).join("");
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

const INK = "#1c1c1a";
const QUIET = "#6b6b66";
const SIZE = 14;
const LEADING = 19;

function cardSvg(node: CanvasNode, title: (path: string) => string): string {
  const color = colorOf(node.color);
  const box = `x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="8"`;
  const line = (text: string, x: number, y: number, more = "") =>
    `<text x="${x}" y="${y}" font-size="${SIZE}" fill="${INK}" ${more}>${escape(text)}</text>`;
  const x = node.x + 12;

  if (node.type === "group") {
    return (
      `<rect ${box} fill="${color ?? "#000000"}" fill-opacity="0.05" stroke="${color ?? "#d8d8d2"}"/>` +
      line(node.label ?? "", x, node.y + 22, `font-weight="600"`)
    );
  }
  const text =
    node.type === "file" ? title(node.file) : node.type === "link" ? node.url : node.text;
  const role = node.type === "text" ? argumentRole(text) : null;
  let top = node.y + 24;
  let svg = `<rect ${box} fill="#ffffff" stroke="${color ?? "#d8d8d2"}" stroke-width="${color ? 2 : 1}"/>`;
  if (role) {
    svg += `<text x="${x}" y="${top - 2}" font-size="11" font-weight="600" letter-spacing="0.8" fill="${color ?? QUIET}">${role.toUpperCase()}</text>`;
    top += 20;
  }
  const lines = wrapText(role ? argumentText(text) : text, node.width - 24, SIZE);
  const room = Math.max(1, Math.floor((node.y + node.height - top - 6) / LEADING) + 1);
  lines.slice(0, room).forEach((each, index) => {
    const last = index === room - 1 && lines.length > room;
    svg += line(last ? `${each.slice(0, -1)}…` : each, x, top + index * LEADING);
  });
  return svg;
}

/** The board as SVG, or null when there is nothing on it. */
export function canvasSvg(
  canvas: Canvas,
  title: (path: string) => string = (path) => path.split("/").pop()!.replace(/\.md$/i, ""),
): { svg: string; width: number; height: number } | null {
  const box = bounds(canvas.nodes);
  if (!box) return null;
  const margin = 32;
  const width = Math.ceil(box.width + margin * 2);
  const height = Math.ceil(box.height + margin * 2);
  const byId = new Map(canvas.nodes.map((node) => [node.id, node]));

  const edges = canvas.edges.map((edge) => {
    const from = byId.get(edge.fromNode);
    const to = byId.get(edge.toNode);
    if (!from || !to) return "";
    const ends =
      (edge.toEnd === "none" ? "" : ` marker-end="url(#arrow)"`) +
      (edge.fromEnd === "arrow" ? ` marker-start="url(#arrow)"` : "");
    const start = anchor(from, edge.fromSide ?? sideFacing(from, to));
    const end = anchor(to, edge.toSide ?? sideFacing(to, from));
    const label = edge.label
      ? `<text x="${(start.x + end.x) / 2}" y="${(start.y + end.y) / 2 - 6}" text-anchor="middle" font-size="12" fill="${QUIET}" stroke="#ffffff" stroke-width="4" paint-order="stroke">${escape(edge.label)}</text>`
      : "";
    return `<path d="${edgePath(from, to, edge)}" fill="none" stroke="${colorOf(edge.color) ?? "#8a8a84"}" stroke-width="2"${ends}/>${label}`;
  });
  const cards = [
    ...canvas.nodes.filter((node) => node.type === "group"),
    ...canvas.nodes.filter((node) => node.type !== "group"),
  ].map((node) => cardSvg(node, title));

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box.x - margin} ${box.y - margin} ${width} ${height}" font-family="Helvetica, Arial, 'Noto Sans', sans-serif">` +
    `<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${QUIET}"/></marker></defs>` +
    `<rect x="${box.x - margin}" y="${box.y - margin}" width="${width}" height="${height}" fill="#ffffff"/>` +
    `${edges.join("")}${cards.join("")}</svg>`;
  return { svg, width, height };
}
