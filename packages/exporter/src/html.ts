import {
  markdownToHtml,
  writeOutCanvases,
  extractMermaidBlocks,
  serializeDocument,
  type WikilinkResolver,
} from "@forkleaf/markdown-engine";
import {
  renderDiagram,
  extractDiagramLinks,
  labelSvg,
  LIGHT_THEME,
  DARK_THEME,
} from "@forkleaf/diagrams";
import type { ExportOptions } from "@forkleaf/types";

/**
 * Turns a note-relative image path into something that survives leaving the
 * app — a `data:` URL.
 *
 * Notes reference images the way a hand-written markdown file does, by a
 * relative path like `../assets/chart.png`. That is the right thing to store,
 * and it is meaningless once the HTML is a file on somebody's desktop or a
 * page inside a print frame: the browser resolves it against the wrong base,
 * gets nothing, and draws a broken-image icon. Every exported image was
 * missing from every PDF for exactly this reason.
 *
 * Resolving is the app's job, not this package's — only the app knows where
 * the bytes are, which for a private repository means a same-origin proxy and
 * for a local workspace means IndexedDB. So the caller passes this in.
 */
export type ImageResolver = (src: string) => Promise<string | null>;

/**
 * Rewrites every `src` in the rendered HTML through the resolver.
 *
 * Done on the HTML rather than on the markdown so it catches images however
 * they were written — markdown syntax, an inline `<img>`, a reference link.
 * A resolver that returns null leaves the original path alone, which is right
 * for an absolute URL and honest for an image we genuinely cannot find.
 */
async function inlineImages(html: string, resolve: ImageResolver): Promise<string> {
  const sources = new Set<string>();
  for (const match of html.matchAll(/<img\b[^>]*?\bsrc="([^"]*)"/gi)) {
    if (match[1]) sources.add(match[1]);
  }
  if (sources.size === 0) return html;

  const resolved = new Map<string, string>();
  await Promise.all(
    [...sources].map(async (src) => {
      try {
        const data = await resolve(src);
        if (data) resolved.set(src, data);
      } catch {
        // One unreadable image must not fail the whole export; the original
        // path stays and the rest of the document is still produced.
      }
    }),
  );

  return html.replace(
    /(<img\b[^>]*?\bsrc=")([^"]*)(")/gi,
    (whole, before: string, src: string, after: string) => {
      const data = resolved.get(src);
      return data ? `${before}${data}${after}` : whole;
    },
  );
}

/**
 * Standalone HTML export.
 *
 * Everything is inlined — styles, and diagrams as SVG — so the resulting file
 * opens correctly from a USB stick with no network. This is also the input to
 * the PDF exporter, which prints it.
 */

/** Replaces each ```mermaid block with its rendered SVG, in document order. */
async function inlineDiagrams(markdown: string, theme: "light" | "dark"): Promise<string> {
  const blocks = extractMermaidBlocks(markdown);
  if (blocks.length === 0) return markdown;

  const palette = theme === "dark" ? DARK_THEME : LIGHT_THEME;
  let result = "";
  let cursor = 0;

  for (const block of blocks) {
    result += markdown.slice(cursor, block.start);

    // A `[[wikilink]]` in a label is a link to a note. Exported, there is no
    // notebook to click through to — but the box should still read as the
    // words somebody wrote rather than showing the brackets.
    const { code } = extractDiagramLinks(block.code);

    const { svg } = await renderDiagram(code, palette);
    result += svg
      ? // Blank lines keep the raw HTML as its own markdown block.
        `\n\n<div class="diagram">${labelSvg(svg, block.code)}</div>\n\n`
      : // Rendering failed: keep the source visible rather than dropping content.
        `\n\n\`\`\`\n${block.code}\n\`\`\`\n\n`;

    cursor = block.end;
  }

  return result + markdown.slice(cursor);
}

/**
 * Markdown → a complete HTML document.
 *
 * Diagram SVGs are spliced in after sanitisation, because the sanitiser used
 * for note content strips SVG entirely — the SVG is separately sanitised by the
 * diagram renderer before it gets here.
 */
export async function toHtml(
  markdown: string,
  frontmatter: Record<string, unknown>,
  options: ExportOptions,
  resolveImage?: ImageResolver,
  resolveWikilink?: WikilinkResolver,
): Promise<string> {
  const body = await toBodyHtml(
    markdown,
    frontmatter,
    options,
    resolveImage,
    resolveWikilink,
    true,
  );

  const page = document(
    options.title,
    forPrinting(withoutRepeatedTitle(body, options.title)),
    options.theme,
    options.suggestUrl ?? null,
    // A screen reader takes the voice, and the browser the hyphens, from this.
    /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(String(frontmatter.lang ?? ""))
      ? String(frontmatter.lang)
      : "en",
  );
  return options.sectionPages
    ? page.replace("</head>", "<style>@media print { h2 { break-before: page; } }</style></head>")
    : page;
}

/**
 * Markdown → the rendered body, without a document around it.
 *
 * Split out of {@link toHtml} because a book needs exactly this and nothing
 * else: forty chapters that each inline the same six kilobytes of CSS are the
 * same six kilobytes served forty times, and the `<head>` a chapter needs —
 * a stylesheet link, a canonical URL, its place in the reading order — is not
 * the `<head>` a downloaded file needs. The rendering is identical either way,
 * which is the point of sharing it rather than writing a second renderer.
 */
export async function toBodyHtml(
  markdown: string,
  frontmatter: Record<string, unknown>,
  options: ExportOptions,
  resolveImage?: ImageResolver,
  resolveWikilink?: WikilinkResolver,
  /** Folded answers and callouts are open: a sheet of paper cannot be clicked. */
  open = false,
): Promise<string> {
  const written = writeOutCanvases(markdown);
  const source = options.includeFrontmatter ? serializeDocument(written, frontmatter) : written;

  const withDiagrams = options.renderDiagrams
    ? await inlineDiagrams(source, options.theme)
    : source;

  // Swap each diagram for an opaque token, render + sanitise the markdown, then
  // put the SVGs back. Without this the sanitiser would strip them.
  const svgs: string[] = [];
  const tokenised = withDiagrams.replace(
    /<div class="diagram">([\s\S]*?)<\/div>/g,
    (_match, svg: string) => {
      svgs.push(svg);
      return `\n\nFORKLEAFDIAGRAM${svgs.length - 1}TOKEN\n\n`;
    },
  );

  let body = markdownToHtml(tokenised, {
    math: "mathml",
    ...(open ? { open } : {}),
    ...(resolveWikilink ? { resolveWikilink } : {}),
  });
  // A link to a note that is not in the file goes nowhere, so it is only words.
  if (!resolveWikilink) body = body.replace(WIKILINK, "$1");
  else if (open) body = body.replace(MISSING_LINK, "$1");
  body = body.replace(
    /FORKLEAFDIAGRAM(\d+)TOKEN/g,
    (_match, index: string) => `<div class="diagram">${svgs[Number(index)] ?? ""}</div>`,
  );
  body = wrapTables(body);

  if (resolveImage) body = await inlineImages(body, resolveImage);

  return body;
}

const WIKILINK = /<a\b[^>]*\bclass="fl-wikilink[^>]*>([\s\S]*?)<\/a>/g;
const MISSING_LINK = /<a\b[^>]*\bclass="fl-wikilink fl-wikilink-missing[^>]*>([\s\S]*?)<\/a>/g;

/**
 * Puts every table in a box of its own that can scroll.
 *
 * A table is the one thing in a note with a width of its own: eight columns
 * of figures need the room eight columns need, and `width: 100%` does not
 * make them fit — it makes the columns too narrow to set their contents, so
 * "North America" stacks one word per line and the whole thing still runs off
 * the right-hand edge of a phone. The page scrolled sideways, which is the
 * single clearest sign that a document was not made for the screen it is on.
 *
 * Inside a box that scrolls, the table keeps its natural width and the page
 * keeps its own. Printing undoes this — a sheet of paper cannot scroll — and
 * the print rules shrink the type instead, which is what a table does on
 * paper everywhere else.
 */
function wrapTables(html: string): string {
  return html.replace(
    /<table\b[\s\S]*?<\/table>/gi,
    (table) => `<div class="table-wrap">${table}</div>`,
  );
}

/**
 * Drops the note's own opening heading when it repeats the document title.
 *
 * Every note here begins `# Its Title`, and the exported document puts that
 * same title in a header block of its own — because a PDF forwarded in an email
 * has no filename left to say what it is. The two together meant every export
 * opened with its title printed twice, one directly under the other, which is
 * the first thing anybody notices about the file.
 *
 * Only an exact match is removed, and only at the very top: a note whose first
 * heading says something else is saying something else, and keeping it is the
 * whole point.
 */
function withoutRepeatedTitle(html: string, title: string): string {
  const wanted = normaliseHeading(title);
  if (!wanted) return html;

  return html.replace(/^\s*<h1\b[^>]*>([\s\S]*?)<\/h1>/i, (whole, inner: string) =>
    normaliseHeading(stripTags(inner)) === wanted ? "" : whole,
  );
}

/**
 * The invitation at the foot of a published page.
 *
 * Programmers have had "suggest a change to what I wrote" for twenty years and
 * call it a pull request. Nobody has ever offered it to people writing notes —
 * a published page is something you read, and that is where it ends.
 *
 * The link goes to the note's own file in the repository it came from, where
 * GitHub's editor forks, commits and opens the request without the reader
 * having to understand that any of that is happening. Said plainly underneath,
 * because "suggest an edit" should not be a euphemism for "you are about to
 * need a GitHub account".
 */
function suggestion(url: string | null): string {
  if (!url) return "";

  return `<aside class="doc-suggest">
  <a class="doc-suggest-link" href="${escapeHtml(url)}" rel="noopener">Suggest an edit</a>
  <span class="doc-suggest-note">Opens this note on GitHub. Your change is sent to the author as a suggestion — nothing here changes until they accept it.</span>
</aside>`;
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, "");
}

/** Whitespace, case and entity differences are not differences in a title. */
function normaliseHeading(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Undoes the reader-facing image loading strategy.
 *
 * The renderer marks every image `loading="lazy"`, which is right in the app —
 * a note with forty screenshots should not fetch forty screenshots to show its
 * first paragraph. It is wrong in a document that is about to be printed: a
 * lazy image only loads when it approaches the viewport, and the print frame
 * has no viewport worth speaking of, so every picture below the first screen
 * stayed unloaded and the PDF came out with gaps where they should have been.
 *
 * `decoding="sync"` is the other half: it keeps the browser from deferring the
 * decode past the moment the page is handed to the printer.
 */
function forPrinting(html: string): string {
  return html.replace(/<img\b/gi, '<img decoding="sync"').replace(/\sloading="lazy"/gi, "");
}

/**
 * The ForkLeaf mark, as inline SVG.
 *
 * Inline rather than linked, because the whole promise of this export is one
 * file that opens from a USB stick with no network — a logo fetched from a
 * server would be the one thing in the document that needed one.
 */
const BRAND_MARK = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21v-7"/><path d="M12 14 6.5 8.5A4 4 0 0 1 5.4 5.7L5 3l2.7.4a4 4 0 0 1 2.8 1.1L12 6"/><path d="m12 14 5.5-5.5a4 4 0 0 0 1.1-2.8L19 3l-2.7.4a4 4 0 0 0-2.8 1.1L12 6"/></svg>`;

/**
 * The stylesheet, as text.
 *
 * Exported because a book links it rather than inlining it. Everything a
 * chapter needs to look like a ForkLeaf document is here, and the book adds
 * its own chrome — contents, chapter navigation — on top of it, so the two
 * cannot drift into looking like different products.
 */
export function pageStyles(theme: "light" | "dark"): string {
  const colors = palette(theme);

  return `  :root {
    --bg: ${colors.bg};
    --fg: ${colors.fg};
    --muted: ${colors.muted};
    --rule: ${colors.rule};
    --accent: ${colors.accent};
    --code-bg: ${colors.code};
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 3rem 1.5rem 6rem;
    background: var(--bg);
    color: var(--fg);
    font: 16px/1.7 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    /* A pasted URL or a hash is one word as far as the browser is concerned,
       and one word wider than the column pushes the whole page sideways. */
    overflow-wrap: break-word;
  }
  main { max-width: 46rem; margin: 0 auto; }
  h1, h2, h3, h4 { line-height: 1.25; margin: 2.5rem 0 1rem; font-weight: 650; }
  h1 { font-size: 2.25rem; margin-top: 0; letter-spacing: -0.02em; }
  h2 { font-size: 1.6rem; }
  h3 { font-size: 1.25rem; }
  p, ul, ol, blockquote, table, pre { margin: 0 0 1.25rem; }
  a { color: var(--accent); }
  hr { border: none; border-top: 1px solid var(--rule); margin: 2.5rem 0; }
  blockquote {
    margin-inline-start: 0;
    padding-block: 0.25rem;
    padding-inline-start: 1.25rem;
    border-inline-start: 3px solid var(--accent);
    color: var(--muted);
  }
  .fl-callout {
    margin: 0 0 1.25rem;
    padding: 0.75rem 1.1rem;
    border-inline-start: 4px solid var(--callout, var(--accent));
    border-radius: 6px;
    background: var(--code-bg);
    break-inside: avoid;
  }
  .fl-callout > :last-child { margin-bottom: 0; }
  .fl-callout-title { margin: 0 0 0.4rem; font-weight: 650; color: var(--callout, var(--accent)); }
  .fl-callout-tip { --callout: #2b8a5a; }
  .fl-callout-warning { --callout: #b26a00; }
  .fl-callout-danger { --callout: #cc3b3b; }
  .fl-callout-question { --callout: #7a5af5; }
  .fl-callout-quote { --callout: var(--muted); }
  .fl-flashcard {
    margin: 0 0 1rem;
    padding: 0.75rem 1rem;
    border: 1px solid var(--rule);
    border-radius: 8px;
    break-inside: avoid;
  }
  .fl-flashcard > summary { font-weight: 600; }
  .fl-flashcard > p { margin: 0.5rem 0 0; }
  math[display="block"] { margin: 1.25rem 0; overflow-x: auto; }
  code {
    font-family: ui-monospace, "SF Mono", Menlo, monospace;
    font-size: 0.9em;
    background: var(--code-bg);
    padding: 0.15em 0.4em;
    border-radius: 4px;
  }
  pre {
    background: var(--code-bg);
    padding: 1rem 1.25rem;
    border-radius: 8px;
    overflow-x: auto;
  }
  pre code { background: none; padding: 0; }
  /* The scroll box a table sits in, from wrapTables. The table keeps its own
     width inside it, so the page never has to widen to hold it. */
  .table-wrap { margin: 0 0 1.25rem; overflow-x: auto; }
  .table-wrap table { margin: 0; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid var(--rule); padding: 0.5rem 0.75rem; text-align: start; }
  th { background: var(--code-bg); font-weight: 600; }
  img { max-width: 100%; height: auto; }
  ul li::marker { color: var(--muted); }
  input[type="checkbox"] { margin-right: 0.5rem; }
  .diagram { margin: 2rem 0; text-align: center; overflow-x: auto; }
  .diagram svg { display: block; margin: 0 auto; }
  /* ── The document's own title block ──────────────────────────────────
     A PDF gets handed on with no filename attached to it once it is in an
     email, so it has to say what it is on the page itself. */
  .doc-head {
    margin: 0 0 2.5rem;
    padding-bottom: 1.25rem;
    border-bottom: 1px solid var(--rule);
  }
  .doc-title {
    margin: 0;
    font-size: 2.25rem;
    line-height: 1.2;
    letter-spacing: -0.02em;
    font-weight: 650;
  }
  .doc-meta { margin: 0.5rem 0 0; color: var(--muted); font-size: 0.85rem; }
  /* The body's own leading H1 would repeat the title block. */
  .doc-head + h1:first-of-type { margin-top: 0; }

  /* ── The invitation to suggest a change ───────────────────────────────
     Set apart from the note and quiet about it: a reader has come to read,
     and this is an offer, not a call to action. Never printed — a sheet of
     paper is not a thing anybody can suggest an edit to. */
  .doc-suggest {
    margin-top: 4rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--rule);
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.5rem 0.75rem;
    font-size: 0.875rem;
  }
  .doc-suggest-link {
    color: var(--accent);
    font-weight: 600;
    text-decoration: none;
    border-bottom: 1px solid currentColor;
  }
  .doc-suggest-note { color: var(--muted); }
  @media print { .doc-suggest { display: none; } }

  /* ── The footer ──────────────────────────────────────────────────────
     Hidden on screen, where the app's own chrome is already saying all of
     this, and shown on paper where nothing else is. */
  .doc-foot { display: none; }

  /* Keep headings with their content and never split a diagram across pages. */
  @media print {
    /* Margins belong to the page, not the body: a body margin is applied once
       at the top of the document, so every page after the first printed into
       the sheet's edge. */
    @page { margin: 18mm 16mm 20mm; }
    body { padding: 0; background: #fff; color: #000; }
    h1, h2, h3 { break-after: avoid; }
    blockquote, .diagram, figure, img { break-inside: avoid; }

    /* ── Code on paper ────────────────────────────────────────────────────
       On screen a code block that is too wide scrolls sideways. A sheet of
       paper does not scroll, so overflow-x: auto printed as a hard cut at
       the right-hand margin: every line of every long line was simply gone
       from the PDF, with nothing to say it had been there. Wrapped instead —
       the same thing a terminal does, and the only choice that loses no
       characters. The indent is kept with pre-wrap, and the continuation
       of a wrapped line is where it falls. */
    pre {
      overflow: visible;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      /* A listing broken across two sheets is still readable; a listing
         pushed whole onto the next sheet leaves half a page blank, and one
         longer than a sheet cannot be kept whole at all. */
      break-inside: auto;
    }
    pre code { white-space: inherit; }

    /* ── Tables on paper ──────────────────────────────────────────────────
       The box that lets a table scroll on screen has nothing to do on paper,
       and overflow on it would clip rather than scroll. The table is
       allowed to break across sheets instead — with its headings repeated on
       each, which is what thead below is for — because keeping a table
       whole means a page break before it and, for anything longer than a
       sheet, a table that cannot be printed at all.

       The type comes down a little, as it does in every printed table: the
       column is 176mm wide here against a screen's unlimited width, and the
       difference between eight columns of figures that fit and eight columns
       that set one word to a line is about this much. */
    .table-wrap { overflow: visible; margin: 0 0 1.25rem; }
    table { break-inside: auto; font-size: 0.82em; }
    th, td { padding: 0.35rem 0.5rem; }
    /* An image taller than a sheet has to be allowed to shrink, or the printer
       clips it at the page edge and the bottom half is simply gone. */
    img { max-height: 88vh; object-fit: contain; }
    /* Same bargain for a diagram, which arrives carrying the sizing it was
       given for a screen: fill the column, and never shrink below 60% of the
       size mermaid laid it out at. That floor is there because a column that
       is too narrow can scroll sideways. A sheet of paper cannot, which is
       why a wide diagram printed with its right-hand side cut off and a tall
       one came out of the printer halved. On paper the sheet is the limit in
       both directions: the width of the text column, and what is left of the
       page. Both of those beat an inline style, so both say so. */
    .diagram { overflow: visible; }
    .diagram svg {
      min-width: 0 !important;
      max-width: 100% !important;
      max-height: 215mm !important;
    }
    /* A line of a paragraph stranded on its own at a page break reads as a
       mistake, and a table whose headings are three sheets back is unusable. */
    p, li, blockquote { orphans: 2; widows: 2; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    /* Backgrounds are what tells a code block from prose; browsers drop them
       when printing unless asked not to. */
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    a { color: inherit; text-decoration: none; }
    /* A link is worth nothing on paper unless you can see where it goes. */
    a[href^="http"]::after {
      content: " (" attr(href) ")";
      font-size: 0.8em;
      color: #555;
      word-break: break-all;
    }
    .doc-head { border-bottom-color: #ccc; }
    .doc-meta { color: #555; }

    /* This was a fixed-position box, on the theory that a fixed box in a paged
       context repeats on every sheet. Printed from a frame it does not: it
       resolves against the frame's own viewport rather than the page, so it
       came down in the middle of a sheet — a hairline ruled through one
       sentence and the title and brand printed on top of the next. A footer
       that lands on the words is worse than no footer at all, and the browser
       prints a page number of its own anyway. So it is a colophon now: once,
       at the end of the document, where nothing can collide with it. */
    .doc-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-top: 12mm;
      padding-top: 2mm;
      border-top: 1px solid #ddd;
      font-size: 9pt;
      color: #666;
      break-inside: avoid;
    }
    .doc-foot-title {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .doc-foot-brand {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      white-space: nowrap;
    }
  }
`;
}

/** The two palettes, which are the only thing the theme actually changes. */
function palette(theme: "light" | "dark") {
  return theme === "dark"
    ? {
        bg: "#14181F",
        fg: "#EDEAE2",
        muted: "#8A93A3",
        rule: "#2A3240",
        accent: "#3FA796",
        code: "#1E2530",
      }
    : {
        bg: "#FFFFFF",
        fg: "#22262E",
        muted: "#6B7280",
        rule: "#E5E3DC",
        accent: "#2F7F72",
        code: "#F5F3ED",
      };
}

function document(
  title: string,
  body: string,
  theme: "light" | "dark",
  suggestUrl: string | null,
  lang: string,
): string {
  return `<!doctype html>
<html lang="${lang}" data-theme="${theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
${pageStyles(theme)}</style>
</head>
<body>
<main>
<header class="doc-head">
  <h1 class="doc-title">${escapeHtml(title)}</h1>
  <p class="doc-meta">${escapeHtml(printedOn())}</p>
</header>
${body}
${suggestion(suggestUrl)}
<footer class="doc-foot" aria-hidden="true">
  <span class="doc-foot-title">${escapeHtml(title)}</span>
  <span class="doc-foot-brand">${BRAND_MARK} ForkLeaf</span>
</footer>
</main>
</body>
</html>`;
}

/** The date the file was made, in the reader's own locale. */
function printedOn(): string {
  try {
    return new Date().toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/** Exported so the book builder escapes titles exactly as pages do. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
