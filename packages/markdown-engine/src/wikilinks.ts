import { visit } from "unist-util-visit";
import type { Root as MdastRoot, Text as MdastText, PhrasingContent, Parent } from "mdast";
import { basename, foldAccents, isMarkdownPath, stripExtension } from "./paths";

/**
 * `[[wikilink]]` support — the syntax that turns a folder of markdown files
 * into a knowledge base.
 *
 * Deliberately the Obsidian dialect rather than an invention of our own:
 * `[[target]]`, `[[target|what to call it]]`, `[[target#heading]]`. Notes are
 * plain files in a git repository whose whole point is that other tools can
 * read them, so the link syntax has to be one those tools already understand.
 *
 * Nothing here resolves anything by itself. Extraction is pure text work, and
 * which note a target refers to is answered by `resolveWikilink` against a list
 * of candidates — because that answer depends on the workspace, which this
 * package knows nothing about.
 */

export interface WikiLink {
  /** The target exactly as written: `Roadmap`, `projects/roadmap`, `notes/a.md`. */
  target: string;
  /** The `#heading` part, without the hash. Null when the link has none. */
  anchor: string | null;
  /** What to display — the `|alias` if there is one, else the target. */
  label: string;
  /** Character offsets of the whole `[[…]]` span in the source. */
  start: number;
  end: number;
  /** True for `![[embed]]`, which references a note rather than linking to it. */
  embed: boolean;
}

/**
 * A note as far as link resolution is concerned.
 *
 * Only the two things a link can name. Keeping it this narrow means the graph
 * can be built from the dashboard's index entries, from stored notes, or from
 * a bare file listing, without any of them having to agree on a Note type.
 */
export interface LinkCandidate {
  path: string;
  title: string;
  /** Other names the note answers to: `aliases:` in its properties. */
  aliases?: readonly string[];
}

/** The `aliases` (or `alias`) property, as Obsidian writes it: a list or one line. */
export function aliasesOf(frontmatter: Record<string, unknown>): string[] {
  const value = frontmatter.aliases ?? frontmatter.alias;
  const list = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
  return list.map((alias) => String(alias ?? "").trim()).filter(Boolean);
}

/**
 * `[[target]]`, `[[target|alias]]`, `[[target#anchor|alias]]`, `![[embed]]`.
 *
 * The target stops at `|` or `#` and cannot contain `[` or `]`, which is what
 * keeps a malformed `[[a]] b]]` from swallowing the rest of the paragraph.
 */
const WIKILINK_RE = /(!?)\[\[([^[\]|#\n]+)(?:#([^[\]|\n]*))?(?:\|([^[\]\n]*))?\]\]/g;

/**
 * Blanks out code so links inside it are not links.
 *
 * Replaced with spaces rather than removed, because every offset this module
 * reports has to point back into the original source — the editor uses them to
 * put the cursor on a link, and a shifted offset lands in the wrong place.
 *
 * Done as a text mask rather than by walking the mdast tree: `[[foo]]` has no
 * node type of its own, so it arrives as text that remark may or may not have
 * split at a `|`, and reassembling it is more fragile than masking the two
 * constructs it must not appear in.
 */
export function maskCode(markdown: string): string {
  let masked = markdown;

  const blank = (match: string) => " ".repeat(match.length);

  // Fenced blocks first: an unmatched backtick inside one must not start an
  // inline span that eats the rest of the document.
  //
  // The opening line is consumed whole before the lazy body starts, or `$`
  // under the `m` flag matches at the end of the opening fence itself and the
  // block is never masked at all — the closing fence then reads as an opener.
  masked = masked.replace(
    /^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^[ \t]*\1[ \t]*$|(?![\s\S]))/gm,
    blank,
  );
  masked = masked.replace(/(`+)(?:[^`]|(?!\1)`)*\1/g, blank);

  return masked;
}

/** Every `[[link]]` in a document, in source order, skipping code. */
export function extractWikilinks(markdown: string): WikiLink[] {
  const masked = maskCode(markdown);
  const links: WikiLink[] = [];

  for (const match of masked.matchAll(WIKILINK_RE)) {
    const target = (match[2] ?? "").trim();
    if (!target) continue;

    const anchor = match[3]?.trim() || null;
    const alias = match[4]?.trim();
    const start = match.index ?? 0;

    links.push({
      target,
      anchor,
      label: alias || (anchor ? `${target} § ${anchor}` : target),
      start,
      end: start + match[0].length,
      embed: match[1] === "!",
    });
  }

  return links;
}

/** Just the targets, deduplicated — what the link graph is built from. */
export function wikilinkTargets(markdown: string): string[] {
  return [...new Set(extractWikilinks(markdown).map((link) => link.target))];
}

/**
 * Normalises a target or path for comparison.
 *
 * Case and separators are levelled because a link is typed by a human and a
 * path is produced by a filesystem, and insisting the two match exactly makes
 * `[[Q3 Roadmap]]` fail to find `q3-roadmap.md` — which is the single most
 * common way a wikilink implementation feels broken.
 */
function fold(value: string): string {
  return foldAccents(value)
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Finds the note a target names, or null.
 *
 * Tried in order of how specific each rule is, so an exact path always beats a
 * title that happens to look similar:
 *
 *   1. the literal path, with or without its extension
 *   2. the same, ignoring case and separator style
 *   3. the filename alone — `[[roadmap]]` finding `projects/roadmap.md`
 *   4. the end of a path — `[[Archive/Index]]` finding `old/Archive/Index.md`,
 *      which is where a notebook imported into a folder ends up
 *   5. the note's title
 *   6. one of its aliases
 *
 * Ambiguity resolves to the shortest path, which is the one nearest the root
 * and, in practice, the one someone typing a bare name meant.
 */
export function resolveWikilink(
  target: string,
  candidates: readonly LinkCandidate[],
): LinkCandidate | null {
  return createLinkResolver(candidates)(target);
}

/**
 * `resolveWikilink`, with the candidates indexed once up front.
 *
 * Resolving against a list means folding every candidate's path and title for
 * every link, which is quadratic over a notebook: two thousand notes with a
 * handful of links each took close to a minute to graph. Folding each
 * candidate once into four lookup tables — one per rule — makes each link a
 * few map reads, and the answers are identical.
 *
 * Use this whenever more than one link is resolved against the same notes.
 */
export function createLinkResolver(
  candidates: readonly LinkCandidate[],
): (target: string) => LinkCandidate | null {
  const byPath = new Map<string, LinkCandidate[]>();
  const byFoldedPath = new Map<string, LinkCandidate[]>();
  const byFilename = new Map<string, LinkCandidate[]>();
  const byTitle = new Map<string, LinkCandidate[]>();
  const byAlias = new Map<string, LinkCandidate[]>();
  const foldedTitles = new Map<LinkCandidate, string>();

  const add = (table: Map<string, LinkCandidate[]>, key: string, candidate: LinkCandidate) => {
    const list = table.get(key);
    if (list) list.push(candidate);
    else table.set(key, [candidate]);
  };

  for (const candidate of candidates) {
    const stripped = stripExtension(candidate.path);
    const foldedTitle = fold(candidate.title);
    foldedTitles.set(candidate, foldedTitle);

    add(byPath, stripped, candidate);
    add(byFoldedPath, fold(stripped), candidate);
    add(byFilename, fold(stripExtension(basename(candidate.path))), candidate);
    add(byTitle, foldedTitle, candidate);
    for (const alias of candidate.aliases ?? []) add(byAlias, fold(alias), candidate);
  }

  return (target) => {
    const wanted = target.replace(/^\.?\//, "");
    const foldedTarget = fold(stripExtension(wanted));

    const tiers = [
      byPath.get(stripExtension(wanted)),
      byFoldedPath.get(foldedTarget),
      byFilename.get(foldedTarget),
      foldedTarget.includes("/")
        ? byFilename
            .get(foldedTarget.slice(foldedTarget.lastIndexOf("/") + 1))
            ?.filter(({ path }) => fold(stripExtension(path)).endsWith(`/${foldedTarget}`))
        : undefined,
      byTitle.get(foldedTarget),
      byAlias.get(foldedTarget),
    ];

    for (const hits of tiers) {
      if (!hits || hits.length === 0) continue;
      if (hits.length === 1) return hits[0]!;

      // Two notes can share a filename. Prefer the one whose title matches too,
      // so `[[q3-roadmap]]` and `[[Q3 roadmap]]` land on the same note instead
      // of on whichever happens to sit nearer the repository root.
      const titled = hits.filter((candidate) => foldedTitles.get(candidate) === foldedTarget);
      const shortlist = titled.length > 0 ? titled : hits;

      return [...shortlist].sort(
        (a, b) => a.path.length - b.path.length || a.path.localeCompare(b.path),
      )[0]!;
    }

    return null;
  };
}

/**
 * The path a `[[target]]` should create if it does not exist yet.
 *
 * A link to a note nobody has written is not a mistake — it is the normal way
 * an outline gets built — so the editor offers to create it, and needs to know
 * where. Targets that already look like a path keep their folder; bare names
 * land beside the note that linked to them.
 */
export function wikilinkToPath(target: string, fromPath = ""): string {
  const cleaned = target.replace(/^\.?\//, "").trim();
  const withExt = isMarkdownPath(cleaned) ? cleaned : `${cleaned}.md`;

  if (withExt.includes("/")) return withExt;

  const folder = fromPath.includes("/") ? fromPath.slice(0, fromPath.lastIndexOf("/")) : "";
  return folder ? `${folder}/${withExt}` : withExt;
}

// ─── Rendering ──────────────────────────────────────────────────────────────

/** What a renderer needs to know to turn one link into an anchor. */
export interface ResolvedWikilink {
  href: string;
  /** False for a link to a note that does not exist — styled differently. */
  exists: boolean;
  /** Tooltip text, e.g. the full path. */
  title?: string;
}

export type WikilinkResolver = (link: WikiLink) => ResolvedWikilink | null;

/**
 * remark plugin: `[[target]]` in text becomes a real link node.
 *
 * Runs over text nodes, which means remark has already excluded code spans and
 * fenced blocks for us — the masking above is for the offset-reporting path,
 * this one gets that exclusion from the parser.
 *
 * Links are emitted with `data-wikilink` carrying the raw target, so the app
 * can intercept a click and open the note in a tab instead of navigating.
 */
export function remarkWikilink(options: { resolve?: WikilinkResolver } = {}) {
  return (tree: MdastRoot) => {
    visit(
      tree,
      "text",
      (node: MdastText, index: number | undefined, parent: Parent | undefined) => {
        if (!parent || index === undefined || !node.value.includes("[[")) return;
        // A wikilink inside a real markdown link would produce nested anchors,
        // which is invalid HTML and renders as a mess.
        if (parent.type === "link" || parent.type === "linkReference") return;

        const parts: PhrasingContent[] = [];
        let cursor = 0;

        for (const link of extractWikilinks(node.value)) {
          if (link.start > cursor) {
            parts.push({ type: "text", value: node.value.slice(cursor, link.start) });
          }

          const resolved = options.resolve?.(link) ?? null;

          parts.push({
            type: "link",
            url: resolved?.href ?? `#${encodeURIComponent(link.target)}`,
            title: resolved?.title ?? null,
            children: [{ type: "text", value: link.label }],
            data: {
              hProperties: {
                className: [
                  "fl-wikilink",
                  resolved?.exists === false ? "fl-wikilink-missing" : "fl-wikilink-found",
                ],
                // hast property names, which serialise to `data-wikilink`
                // and `data-wikilink-anchor`; the sanitiser matches on these.
                dataWikilink: link.target,
                ...(link.anchor ? { dataWikilinkAnchor: link.anchor } : {}),
              },
            },
          });

          cursor = link.end;
        }

        if (parts.length === 0) return;
        if (cursor < node.value.length) {
          parts.push({ type: "text", value: node.value.slice(cursor) });
        }

        parent.children.splice(index, 1, ...parts);
        return index + parts.length;
      },
    );
  };
}

// ─── The link graph ─────────────────────────────────────────────────────────

/** One end of a link, as the backlinks panel shows it. */
export interface LinkRef {
  /** Path of the note the link is written in. */
  from: string;
  /** Path of the note it points at, or null when nothing matched. */
  to: string | null;
  /** The target as typed, which is what an unresolved link has to show. */
  target: string;
  anchor: string | null;
  /** The line of `from` the link sits on, so the panel can quote it. */
  context: string;
}

export interface LinkGraph {
  /** path → the links written in that note. */
  outgoing: Map<string, LinkRef[]>;
  /** path → the links pointing at it from elsewhere. */
  backlinks: Map<string, LinkRef[]>;
  /** Targets that matched no note, most linked first — the "wanted" list. */
  unresolved: { target: string; from: string[] }[];
}

/** A document to index, as the graph builder sees it. */
export interface LinkSource extends LinkCandidate {
  content: string;
}

/**
 * Builds the whole link graph in one pass.
 *
 * Recomputed rather than maintained incrementally: the index is already
 * rebuilt whenever notes change, and a graph over a few thousand notes is a
 * few milliseconds of string work. An incremental version would need to track
 * which unresolved targets a newly created note now satisfies, which is the
 * kind of bookkeeping that quietly goes stale.
 */
export function buildLinkGraph(sources: readonly LinkSource[]): LinkGraph {
  const outgoing = new Map<string, LinkRef[]>();
  const backlinks = new Map<string, LinkRef[]>();
  const wanted = new Map<string, Set<string>>();
  const resolve = createLinkResolver(sources);

  for (const source of sources) {
    const refs: LinkRef[] = [];

    for (const link of extractWikilinks(source.content)) {
      if (link.embed) continue;

      const match = resolve(link.target);
      const ref: LinkRef = {
        from: source.path,
        to: match?.path ?? null,
        target: link.target,
        anchor: link.anchor,
        context: lineAt(source.content, link.start),
      };

      refs.push(ref);

      if (ref.to && ref.to !== source.path) {
        const inbound = backlinks.get(ref.to) ?? [];
        inbound.push(ref);
        backlinks.set(ref.to, inbound);
      } else if (!ref.to) {
        const from = wanted.get(link.target) ?? new Set<string>();
        from.add(source.path);
        wanted.set(link.target, from);
      }
    }

    outgoing.set(source.path, refs);
  }

  const unresolved = [...wanted.entries()]
    .map(([target, from]) => ({ target, from: [...from].sort() }))
    .sort((a, b) => b.from.length - a.from.length || a.target.localeCompare(b.target));

  return { outgoing, backlinks, unresolved };
}

/** The whole source line an offset falls on, trimmed — the backlink's context. */
function lineAt(content: string, offset: number): string {
  const start = content.lastIndexOf("\n", offset - 1) + 1;
  const end = content.indexOf("\n", offset);
  return content.slice(start, end === -1 ? content.length : end).trim();
}

/**
 * The notes around one note, and how far away each of them is.
 *
 * A link graph is built for backlinks — "what points at this?" — and answers a
 * second question for free that nothing was asking it: which notes are *about
 * the same thing* as the one somebody is looking at. Links run both ways here,
 * because a note you linked to and a note that linked to you are equally near
 * in the only sense that matters: you decided they belonged together.
 *
 * Breadth-first, so the first distance found for a note is its shortest, and
 * bounded by `hops` because the third ring out of a well-linked notebook is
 * most of the notebook — at which point "nearby" has stopped meaning anything.
 *
 * The starting note is not in the result. It is not near itself; it is itself,
 * and every caller has it already.
 */
export function neighbourhood(graph: LinkGraph, from: string, hops = 2): Map<string, number> {
  const distances = new Map<string, number>();
  let frontier = [from];

  for (let distance = 1; distance <= hops && frontier.length > 0; distance += 1) {
    const next: string[] = [];

    for (const path of frontier) {
      const linked = [
        ...(graph.outgoing.get(path) ?? []).map((ref) => ref.to),
        ...(graph.backlinks.get(path) ?? []).map((ref) => ref.from),
      ];

      for (const neighbour of linked) {
        // An unresolved link points at nothing, and a cycle back to the start
        // is not a discovery about the neighbourhood.
        if (!neighbour || neighbour === from || distances.has(neighbour)) continue;
        distances.set(neighbour, distance);
        next.push(neighbour);
      }
    }

    frontier = next;
  }

  return distances;
}
