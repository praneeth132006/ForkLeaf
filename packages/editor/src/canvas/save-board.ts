import {
  canvasSvg,
  type ArgumentBoard,
  type ArgumentCard,
  type Canvas,
} from "@forkleaf/markdown-engine";

/** Taking a board out of the note: a picture of it, or an argument on one page. */

/** Browsers refuse a drawing much larger than this, and give back an empty one. */
const LONGEST = 8000;

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function saveBoard(
  canvas: Canvas,
  format: "png" | "svg",
  name: string,
  title?: (path: string) => string,
): Promise<void> {
  const picture = canvasSvg(canvas, title);
  if (!picture) return;
  const { svg, width, height } = picture;
  if (format === "svg") {
    download(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${name}.svg`);
    return;
  }
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("The picture could not be drawn"));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  const scale = Math.min(2, LONGEST / Math.max(width, height));
  const drawing = document.createElement("canvas");
  drawing.width = Math.round(width * scale);
  drawing.height = Math.round(height * scale);
  const context = drawing.getContext("2d");
  if (!context) throw new Error("This browser cannot draw the picture");
  context.drawImage(image, 0, 0, drawing.width, drawing.height);
  const blob = await new Promise<Blob | null>((resolve) => drawing.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The picture could not be made");
  download(blob, `${name}.png`);
}

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (each) => `&#${each.charCodeAt(0)};`).replace(/\n/g, "<br>");

/** The argument as a page of text: claim, reasons with evidence, objections with answers. */
export function handoutHtml(board: ArgumentBoard): string {
  const list = (cards: readonly ArgumentCard[], kind: string): string =>
    cards.length === 0
      ? ""
      : `<ul>${cards.map((card) => `<li><b>${kind}</b> ${escape(card.text)}${card.evidence.length > 0 ? list(card.evidence, "Evidence:") : ""}</li>`).join("")}</ul>`;
  const point = (card: ArgumentCard) =>
    `<li><strong>${escape(card.text)}</strong>${list(card.evidence, "Evidence:")}${list(card.answers ?? [], "Answer:")}</li>`;
  const section = (heading: string, cards: readonly ArgumentCard[]) =>
    cards.length === 0 ? "" : `<h2>${heading}</h2><ol>${cards.map(point).join("")}</ol>`;
  return (
    `<!doctype html><html><head><meta charset="utf-8"><title>${escape(board.claim.text.split("\n")[0]!)}</title><style>` +
    `@page{size:A4;margin:14mm}html{font-size:12pt}body{margin:0;font:1rem/1.4 Georgia,serif;color:#000}` +
    `h1{font-size:1.5em;line-height:1.2;margin:0 0 .5em}h2{font-size:1.1em;margin:.9em 0 .3em}` +
    `ol,ul{margin:.2em 0;padding-left:1.4em}li{margin:.3em 0;overflow-wrap:anywhere}li strong{font-weight:600}ul b{font-weight:600;color:#555}` +
    `</style></head><body><h1>${escape(board.claim.text)}</h1>${list(board.claim.evidence, "Evidence:")}` +
    `${section("Reasons", board.reasons)}${section("Objections", board.objections)}` +
    `${section("Other points", [...board.loose, ...board.others])}</body></html>`
  );
}

/** Prints the argument, set as large as still fits one page. */
export async function printHandout(board: ArgumentBoard): Promise<void> {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  // The printable part of an A4 page with the margins above.
  frame.style.cssText =
    "position:fixed;left:-10000px;top:0;width:182mm;height:269mm;border:0;opacity:0;pointer-events:none";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const view = frame.contentWindow;
  if (!doc || !view) {
    frame.remove();
    throw new Error("The page could not be opened for printing");
  }
  doc.open();
  doc.write(handoutHtml(board));
  doc.close();
  await new Promise((resolve) => setTimeout(resolve, 100));
  // Below this nobody can read it; a longer argument runs to a second page.
  for (let size = 12; size > 7 && doc.body.scrollHeight > frame.clientHeight; size -= 0.5) {
    doc.documentElement.style.fontSize = `${size - 0.5}pt`;
  }
  view.addEventListener("afterprint", () => setTimeout(() => frame.remove(), 0));
  setTimeout(() => frame.remove(), 5 * 60_000);
  view.focus();
  view.print();
}
