/**
 * Reading a title and `<meta>` tags out of a page somebody else wrote.
 *
 * Done with `indexOf` rather than with patterns like `/<title[^>]*>…/`. On a
 * page that opens a tag thousands of times and never closes one, such a
 * pattern rescans the rest of the page from every opening: half a megabyte of
 * `<title ` took sixteen seconds, during which the server answered nobody.
 * Here every character is looked at a fixed number of times.
 */

/** The longest tag worth reading. Real ones are far shorter. */
const MAX_TAG = 4096;

/** Lower case for ASCII only, so every character stays at the same index. */
const lowered = (text: string) => text.replace(/[A-Z]+/g, (run) => run.toLowerCase());

/** Tags of one name, as written, in order. */
function* openTags(html: string, name: string): Generator<{ tag: string; end: number }> {
  const lower = lowered(html);
  const opening = `<${name}`;
  let from = 0;

  while (true) {
    const start = lower.indexOf(opening, from);
    if (start === -1) return;
    from = start + opening.length;

    // `<metadata>` is not `<meta>`.
    if (!/[\s/>]/.test(html[from] ?? "")) continue;

    const close = html.indexOf(">", from);
    // No tag closes after this point, so none of the later ones do either.
    if (close === -1) return;

    from = close + 1;
    if (close - start <= MAX_TAG) yield { tag: html.slice(start, from), end: from };
  }
}

/** What is inside the first `<title>`, entities and all, or null. */
export function titleText(html: string): string | null {
  for (const { end } of openTags(html, "title")) {
    const close = lowered(html).indexOf("</title>", end);
    return close === -1 ? null : html.slice(end, close);
  }
  return null;
}

/** Every `<meta …>` tag, as written. */
export function metaTags(html: string): string[] {
  return Array.from(openTags(html, "meta"), ({ tag }) => tag);
}

/**
 * Reads a response up to the end of its `<head>` (or the first of `endings`),
 * or to `limit` characters.
 *
 * Only the newest piece is searched for the ending, with enough of the piece
 * before it to catch one split across the two.
 */
export async function readHtmlHead(
  response: Response,
  limit: number,
  endings: readonly string[] = ["</head>"],
): Promise<string | null> {
  const type = response.headers.get("content-type") ?? "";
  if (!type.includes("html")) return null;

  const reader = response.body?.getReader();
  if (!reader) return null;

  const overlap = Math.max(...endings.map((ending) => ending.length)) - 1;
  const decoder = new TextDecoder();
  const pieces: string[] = [];
  let length = 0;
  let tail = "";

  try {
    while (length < limit) {
      const { done, value } = await reader.read();
      if (done) break;

      const piece = decoder.decode(value, { stream: true });
      pieces.push(piece);
      length += piece.length;

      const recent = lowered(tail + piece);
      if (endings.some((ending) => recent.includes(ending))) break;
      tail = recent.slice(-overlap);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  return pieces.join("").slice(0, limit);
}
