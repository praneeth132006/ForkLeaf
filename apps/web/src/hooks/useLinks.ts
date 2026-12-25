"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  aliasesOf,
  buildLinkGraph,
  createLinkResolver,
  deriveTitle,
  extractOutline,
  extractTags,
  wikilinkToPath,
  type LinkGraph,
  type LinkRef,
  type LinkSource,
  type ResolvedWikilink,
  parseRepoTarget,
  repoTargetUrl,
  type WikiLink,
  type LinkCandidate,
} from "@forkleaf/markdown-engine";
import type { LinkTarget } from "@forkleaf/editor";
import type { Note } from "@forkleaf/types";
import { humanise, isMarkdown, slugOf } from "@/lib/library";

/**
 * The `[[wikilink]]` graph for the workspace currently open.
 *
 * Built here rather than in the notebook hook because it is derived state and
 * nothing writes it: the notebook owns notes, tabs and the sync engine, and
 * bolting a second index onto it would mean rebuilding the graph inside every
 * save. This reads the same notes and answers a different question.
 *
 * Every path in the repository is a candidate target, not only the notes that
 * have been read. A link to a note nobody has opened on this device still has
 * to resolve, or the graph would depend on browsing history.
 */

export interface LinkIndexInput {
  workspaceId: string | null;
  /** Every markdown path in the repository, from the tree. */
  paths: string[];
  /** The open notes, whose content is fresher than anything in storage. */
  openNotes: Note[];
  /** Reads every note stored locally for this workspace. */
  loadNotes: () => Promise<Note[]>;
  /** Moves on when more notes have been stored, to read them again. */
  storedVersion?: number;
  /** Where a resolved link should point, for middle-click and copy-link. */
  hrefFor: (path: string) => string;
  /**
   * The repository this workspace is, for `[[repo:…]]` links.
   *
   * Absent for a local workspace, where a link naming a file in a repository
   * has nothing to resolve against and correctly stays unresolved.
   */
  repo?: { owner: string; repo: string; branch: string } | null;
}

export interface LinkIndex {
  /** False until the first build finishes; the panel says so until then. */
  ready: boolean;
  graph: LinkGraph;
  /** What the renderer needs: a link in, an href and existence out. */
  resolve: (link: WikiLink) => ResolvedWikilink | null;
  /** The note a target names, or null. */
  pathFor: (target: string) => string | null;
  /** Where a link to a note that does not exist yet should create it. */
  createPathFor: (target: string, fromPath: string) => string;
  backlinksFor: (path: string) => LinkRef[];
  outgoingFor: (path: string) => LinkRef[];
  /** Title by path, so the panel can name a note it has never read. */
  titleFor: (path: string) => string;
  /** What `[[` offers while it is typed. */
  notes: () => LinkTarget[];
  headingsOf: (path: string) => string[];
  /** Every tag in the notebook, the most used first. */
  tags: () => string[];
  /** The tags of each note that has any. */
  tagsByPath: () => ReadonlyMap<string, readonly string[]>;
}

const EMPTY_GRAPH: LinkGraph = { outgoing: new Map(), backlinks: new Map(), unresolved: [] };
/** Shared, so a not-yet-ready render does not invalidate the memo below. */
const NO_NOTES: Note[] = [];

/**
 * How long to wait after a keystroke before rebuilding the graph.
 *
 * The graph is cheap but not free, and nobody needs the backlinks panel to
 * update mid-word. Long enough to coalesce a burst of typing, short enough
 * that finishing a link and glancing right shows it.
 */
const REBUILD_DELAY_MS = 500;

export function useLinks({
  workspaceId,
  paths,
  openNotes,
  loadNotes,
  storedVersion = 0,
  hrefFor,
  repo = null,
}: LinkIndexInput): LinkIndex {
  /**
   * The notes read from storage, tagged with what they were read for.
   *
   * Tagging them is what makes `ready` derivable instead of a second piece of
   * state: the index is up to date exactly when the last read was for the
   * workspace and tree currently on screen. A separate `ready` flag would have
   * to be set synchronously at the top of the effect, which is a cascading
   * render for a value that is already implied.
   */
  const [loaded, setLoaded] = useState<{
    workspaceId: string | null;
    paths: string[];
    notes: Note[];
  }>({ workspaceId: null, paths: [], notes: [] });

  // Read through a ref so the load below does not re-run every time the
  // notebook hands back a new callback identity, which is every render.
  const loadRef = useRef(loadNotes);
  useEffect(() => {
    loadRef.current = loadNotes;
  });

  useEffect(() => {
    let cancelled = false;

    // Always through the async path, even with nothing to read: it keeps the
    // state write out of the effect body, where it would cascade.
    void (async () => {
      const notes = workspaceId
        ? await loadRef.current().catch(() => {
            // A library that cannot be read is a library with no backlinks,
            // not a broken editor. Nothing else changes.
            return [] as Note[];
          })
        : [];

      if (!cancelled) setLoaded({ workspaceId, paths, notes });
    })();

    return () => {
      cancelled = true;
    };
    // `paths` is a dependency on purpose: a note created or deleted changes
    // the tree, and the stored set has to be re-read to match it.
  }, [workspaceId, paths, storedVersion]);

  const ready = loaded.workspaceId === workspaceId && loaded.paths === paths;
  const stored = ready ? loaded.notes : NO_NOTES;

  /**
   * The open notes' content, as one string.
   *
   * Used as the debounce key rather than the notes themselves, which are new
   * objects on every keystroke — the graph depends only on what is written in
   * them, and rebuilding for a cursor move would be pure waste.
   */
  const openKey = useMemo(
    () => openNotes.map((note) => `${note.path}:${note.content}`).join("\u0000"),
    [openNotes],
  );

  const [settledKey, setSettledKey] = useState(openKey);

  useEffect(() => {
    const timer = window.setTimeout(() => setSettledKey(openKey), REBUILD_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [openKey]);

  const sources = useMemo<LinkSource[]>(() => {
    const byPath = new Map<string, LinkSource>();

    // Order matters: every path in the repository first, then whatever has
    // been read on this device, then the open tabs — each layer knowing more
    // about the note than the one before it.
    for (const path of paths) {
      byPath.set(path, { path, title: humanise(slugOf(path)), content: "" });
    }

    for (const note of [...stored, ...openNotes]) {
      byPath.set(note.path, {
        path: note.path,
        title: deriveTitle(note.content, note.frontmatter.title, note.path),
        aliases: aliasesOf(note.frontmatter),
        content: note.content,
      });
    }

    return [...byPath.values()];
    // `settledKey` stands in for the open notes' content: it is what decides
    // when this recomputes, while `openNotes` is only read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paths, stored, settledKey]);

  const graph = useMemo(
    () => (sources.length === 0 ? EMPTY_GRAPH : buildLinkGraph(sources)),
    [sources],
  );

  const titles = useMemo(
    () => new Map(sources.map((source) => [source.path, source.title] as const)),
    [sources],
  );

  // Indexed once per rebuild: every link the preview renders resolves through
  // this, and resolving against the bare list is a pass over every note.
  const resolveTarget = useMemo(() => createLinkResolver(sources), [sources]);

  const pathFor = useCallback(
    (target: string) => resolveTarget(target)?.path ?? null,
    [resolveTarget],
  );

  const suggestions = useMemo(
    () => suggestionsFrom(sources, resolveTarget, () => [...stored, ...openNotes]),
    // The open notes are read, and `sources` is what says they have changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sources, stored, resolveTarget],
  );

  const resolve = useCallback(
    (link: WikiLink): ResolvedWikilink => {
      /**
       * A link naming a file in a repository resolves to github.com.
       *
       * Checked before the note resolver, not after: `repo:scripts/scan.sh`
       * would never match a note, so falling through would render every one of
       * these as a broken link to a note nobody wrote.
       */
      const repoTarget = parseRepoTarget(link.target);
      if (repoTarget) {
        if (!repo) {
          return {
            href: `#${encodeURIComponent(link.target)}`,
            exists: false,
            title: "Connect a repository to follow this link",
          };
        }

        return {
          href: repoTargetUrl(repoTarget, repo),
          exists: true,
          title: repoTarget.ref ? `${repoTarget.path} at ${repoTarget.ref}` : repoTarget.path,
        };
      }

      const match = resolveTarget(link.target);

      if (!match) {
        return {
          href: `#${encodeURIComponent(link.target)}`,
          exists: false,
          title: `No note called "${link.target}" yet`,
        };
      }

      const anchor = link.anchor ? `#${encodeURIComponent(link.anchor)}` : "";
      return { href: `${hrefFor(match.path)}${anchor}`, exists: true, title: match.path };
    },
    [resolveTarget, hrefFor, repo],
  );

  return useMemo(
    () => ({
      ready,
      graph,
      resolve,
      pathFor,
      createPathFor: wikilinkToPath,
      backlinksFor: (path: string) => graph.backlinks.get(path) ?? [],
      outgoingFor: (path: string) => graph.outgoing.get(path) ?? [],
      titleFor: (path: string) => titles.get(path) ?? humanise(slugOf(path)),
      ...suggestions,
    }),
    [ready, graph, resolve, pathFor, titles, suggestions],
  );
}

/** What `[[` and `#` offer: worked out when first asked for, and then kept. */
function suggestionsFrom(
  sources: readonly LinkSource[],
  resolveTarget: (target: string) => LinkCandidate | null,
  read: () => Note[],
): Pick<LinkIndex, "notes" | "tags" | "tagsByPath" | "headingsOf"> {
  let notes: LinkTarget[] | null = null;
  let tags: string[] | null = null;
  let byPath: Map<string, readonly string[]> | null = null;

  const tagsByPath = () => {
    byPath ??= new Map(
      read()
        .map((note) => [note.path, extractTags(note.content, note.frontmatter.tags)] as const)
        .filter(([, found]) => found.length > 0),
    );
    return byPath;
  };

  /** The name to write: the title, else the file's name, else the whole path. */
  const nameFor = (source: LinkSource): string =>
    [source.title, slugOf(source.path)].find(
      (name) => !/[[\]|#]/.test(name) && resolveTarget(name)?.path === source.path,
    ) ?? source.path.replace(/\.mdx?$/i, "");

  return {
    notes: () => {
      notes ??= sources
        .filter((source) => isMarkdown(source.path))
        .map((source) => ({
          path: source.path,
          title: source.title,
          aliases: source.aliases ?? [],
          insert: () => nameFor(source),
        }))
        .sort((a, b) => a.title.localeCompare(b.title));
      return notes;
    },
    tags: () => {
      if (!tags) {
        const counts = new Map<string, number>();
        for (const found of tagsByPath().values()) {
          for (const tag of found) counts.set(tag, (counts.get(tag) ?? 0) + 1);
        }
        tags = [...counts].sort((a, b) => b[1] - a[1]).map(([tag]) => tag);
      }
      return tags;
    },
    tagsByPath,
    headingsOf: (path) => {
      const source = sources.find((candidate) => candidate.path === path);
      return source ? extractOutline(source.content).map((entry) => entry.text) : [];
    },
  };
}
