"use client";

import { markdownToCopy } from "@/lib/copy-markdown";
import React, { useCallback, useMemo, useState } from "react";
import type { Note, NoteFrontmatter, SyncMode, Workspace } from "@forkleaf/types";
import type { LinkRef, RepoTarget } from "@forkleaf/markdown-engine";
import { useSettled } from "@/hooks/useSettled";
import { extractOutline, documentStats } from "@forkleaf/markdown-engine";
import { exportNote, printToPdf, downloadResult } from "@forkleaf/exporter";
import { exportImageResolver } from "@/lib/export-images";
import { NoteFreshness, hasFreshnessToReport } from "@/components/NoteFreshness";
import { deriveTitle } from "@forkleaf/markdown-engine";
import type { Resurfaced } from "@/lib/resurface";

export interface EditorRightPanelProps {
  collapsed: boolean;
  onToggle: () => void;
  /** Out over the note for as long as the mouse is on it; the button pins it. */
  atEdge?: boolean;
  note: Note | null;
  workspace: Workspace | null;
  onFrontmatterChange: (frontmatter: NoteFrontmatter) => void;
  /** Opens the full export dialog, for the formats and options not shortcut here. */
  onExport: () => void;
  onShowHistory: () => void;
  /**
   * Opens the replay of how this note was written.
   *
   * Its own button rather than a tab you have to know about: the replay was
   * only reachable by opening history and noticing a second tab, which is a
   * place nobody looks for something they have never heard of.
   */
  /**
   * Opens the per-paragraph attribution view.
   *
   * Beside the replay, because they answer the two halves of the same
   * question — how this page grew, and which parts of it are old.
   */
  /** Rewrites the note, for re-pinning a repository link. */
  onRewrite?: (content: string) => void;
  /** Absent for a local workspace, which has no pull requests to read. */
  onReview?: () => void;
  /** Opens the file picker; absent for a workspace with no repository. */
  onLinkFile?: () => void;
  /** Reads a linked file in place, rather than sending the reader to github.com. */
  onOpenFile?: (target: RepoTarget) => void;
  /**
   * True when this note is locked against editing.
   *
   * The properties here are text fields like any other, and a title
   * half-retyped by accident is exactly what locking exists to prevent. The
   * writes are refused upstream regardless — this is so the panel says so
   * rather than accepting keystrokes and quietly dropping them, which is the
   * worst of both.
   */
  locked?: boolean;
  /**
   * True when the note is encrypted. Its properties are sealed inside it, so
   * the panel says that instead of pointing at the padlock, which cannot help.
   */
  encrypted?: boolean;
  /** Opens the capture dialog; absent when signed out. */
  onCapture?: () => void;
  /** Opens the publish dialog. Absent for a workspace with no repository. */
  onPublish?: (() => void) | undefined;
  /**
   * Where this note is published, or null if it is not.
   *
   * The panel is where somebody looks to find out what is true about the note
   * they have open, and "this one is public, at this address" belongs in that
   * list. Before this, publishing left no trace anywhere in the app once the
   * dialog was closed.
   */
  published?: { url: string | null } | undefined;
  /** Drives the auto-save indicator in the panel header. */
  syncMode: SyncMode;
  onSyncNow: () => void;
  /** The `[[wikilink]]` neighbourhood of this note. */
  links: NoteLinks;
  /** Older notes worth reading again today, with why each was chosen. */
  resurfaced?: readonly Resurfaced[];
  onOpenNote?: (path: string) => void;
  /** Object URLs for assets held on this device, keyed by repository path. */
  assetUrls: Readonly<Record<string, string>>;
}

/** What the Links section draws, and what it can do. */
export interface NoteLinks {
  /** False while the graph is still being built. */
  ready: boolean;
  /** Notes linking *to* this one. */
  backlinks: LinkRef[];
  /** Links written *in* this one. */
  outgoing: LinkRef[];
  /** Display title for a path, so a note never read still has a name. */
  titleFor: (path: string) => string;
  onOpen: (path: string) => void;
  /** Creates the note a link points at but that nobody has written yet. */
  onCreate: (target: string) => void;
}

/**
 * Frontmatter keys the panel does not offer as free-text fields.
 *
 * Either they have a dedicated editor above (title, tags) or they are
 * maintained by the app on every save (created, updated, editedBy, generator).
 * Showing a machine-written field as an editable box invites someone to change
 * it and then watch it revert on the next keystroke.
 */
const RESERVED = new Set([
  "title",
  "tags",
  "created",
  "updated",
  "editedBy",
  "generator",
  // Set beside the word count.
  "word-limit",
]);

/**
 * Right panel: everything true about the document that is not the document.
 *
 * Properties and the outline used to be two tabs, which meant the panel could
 * only ever answer one of "what is this note" and "what is in it" — and the
 * reader had to remember which tab the thing they wanted was behind. It is one
 * scrolling column now: identity, then measurements, then the things you can
 * do with it, then its shape. Nothing is hidden behind a tab.
 *
 * Properties are the note's YAML frontmatter, edited directly — what is shown
 * here is literally what is written into the file, so notes stay portable to
 * Obsidian, Jekyll, Hugo or plain git.
 */
export function EditorRightPanel({
  collapsed,
  onToggle,
  atEdge = false,
  note,
  workspace,
  onFrontmatterChange,
  onExport,
  onShowHistory,
  onReview,
  onLinkFile,
  onOpenFile,
  onCapture,
  locked = false,
  encrypted = false,
  onRewrite,
  onPublish,
  published,
  syncMode,
  onSyncNow,
  links,
  assetUrls,
  resurfaced,
  onOpenNote,
}: EditorRightPanelProps) {
  const [newKey, setNewKey] = useState("");
  const [newTag, setNewTag] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const settled = useSettled(note);
  const outline = useMemo(() => (settled ? extractOutline(settled.content) : []), [settled]);
  const stats = useMemo(() => (settled ? documentStats(settled.content) : null), [settled]);

  // Memoised because `update` closes over it: a fresh `{}` each render would
  // rebuild that callback on every keystroke.
  const frontmatter = useMemo(() => note?.frontmatter ?? {}, [note?.frontmatter]);
  const tags = Array.isArray(frontmatter.tags) ? (frontmatter.tags as string[]) : [];
  const wordLimit =
    Number(frontmatter["word-limit"]) > 0 ? Number(frontmatter["word-limit"]) : null;
  const custom = Object.entries(frontmatter).filter(([key]) => !RESERVED.has(key));

  const update = useCallback(
    (patch: NoteFrontmatter) => {
      const next = { ...frontmatter, ...patch };
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined) delete next[key];
      }
      onFrontmatterChange(next);
    },
    [frontmatter, onFrontmatterChange],
  );

  const copyMarkdown = useCallback(async () => {
    if (!note) return;
    // The frontmatter goes with it: what is copied is the file, not a view of
    // the file, which is what "Copy Markdown" has to mean in an app whose
    // whole premise is that the file is the real thing.
    // Only the times it was written are left behind.
    await navigator.clipboard.writeText(markdownToCopy(note));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }, [note]);

  const runExport = useCallback(
    async (format: "html" | "pdf") => {
      if (!note) return;

      setBusy(format);
      try {
        const options = {
          format,
          title: deriveTitle(note.content, note.frontmatter.title, note.path),
          includeFrontmatter: false,
          renderDiagrams: true,
          theme: "light" as const,
        };

        // Images travel as data URLs, so the file that leaves carries its
        // pictures rather than pointing at a place the reader does not have.
        const images = exportImageResolver(workspace, note.path, assetUrls);

        // PDF goes through the browser's print pipeline, which is the only way
        // to get selectable text without shipping a rendering engine.
        if (format === "pdf") await printToPdf(note, options, images);
        else downloadResult(await exportNote(note, options, images));
      } finally {
        setBusy(null);
      }
    },
    [note, workspace, assetUrls],
  );

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onToggle}
        title="Show document panel"
        aria-label="Show document panel"
        className="w-8 shrink-0 text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
      >
        ‹
      </button>
    );
  }

  // History comes from the repository, so it only exists once one is connected.
  const hasHistory = Boolean(workspace && !workspace.isLocal && note);

  return (
    <aside className="flex w-full min-w-0 shrink-0 flex-col">
      {/* ── Header: the one thing people check without looking away ─────── */}
      <div className="flex h-[52px] shrink-0 items-center gap-2 border-b border-[var(--fl-border)] px-3">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[12px]">
          {syncMode === "auto" ? (
            <>
              <CheckGlyph />
              <span className="truncate text-[var(--fl-text)]">Auto-save ON</span>
            </>
          ) : (
            <>
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--fl-warn)]" />
              <span className="truncate text-[var(--fl-muted)]">
                {syncMode === "manual" ? "Auto-save off" : "Auto-save on a timer"}
              </span>
            </>
          )}
        </span>

        <button
          type="button"
          onClick={onSyncNow}
          title="Sync now (⌘S)"
          aria-label="Sync now"
          className="shrink-0 rounded-lg p-1.5 text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
        >
          <RefreshGlyph />
        </button>

        <button
          type="button"
          onClick={onToggle}
          title={atEdge ? "Keep the panel open" : "Hide panel"}
          aria-label={atEdge ? "Keep the panel open" : "Hide panel"}
          className="shrink-0 rounded-lg p-1.5 text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
        >
          ›
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!note ? (
          <p className="px-4 py-10 text-center text-[12.5px] leading-relaxed text-[var(--fl-muted)]">
            Open a note to see its properties, statistics and outline.
          </p>
        ) : (
          <>
            {/* ── Document ──────────────────────────────────────────────── */}
            {/* A `fieldset` rather than `disabled` on each control: it
                disables everything nested inside it, including controls added
                later, which is the difference between a lock and a list of
                places somebody remembered to lock. */}
            <fieldset disabled={locked} className="contents">
              <Section title="Document">
                <label className="block">
                  <span className="mb-1.5 block text-[12px] text-[var(--fl-muted)]">Title</span>
                  <input
                    value={(frontmatter.title as string) ?? ""}
                    onChange={(event) => update({ title: event.target.value })}
                    placeholder="Untitled"
                    className="fl-input"
                  />
                </label>

                <div className="mt-3">
                  <span className="mb-1.5 block text-[12px] text-[var(--fl-muted)]">Tags</span>

                  <div className="flex min-h-[38px] flex-wrap items-center gap-1.5 rounded-lg border border-[var(--fl-border)] bg-[var(--fl-surface)] px-2 py-1.5">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="flex items-center gap-1 rounded-md bg-[var(--fl-accent-soft)] px-1.5 py-0.5 text-[11.5px] text-[var(--fl-accent)]"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => update({ tags: tags.filter((t) => t !== tag) })}
                          aria-label={`Remove tag ${tag}`}
                          className="opacity-70 transition-opacity hover:opacity-100"
                        >
                          <CrossGlyph />
                        </button>
                      </span>
                    ))}

                    {newTag === null ? (
                      <button
                        type="button"
                        onClick={() => setNewTag("")}
                        aria-label="Add a tag"
                        className="ml-auto rounded p-0.5 text-[var(--fl-muted)] transition-colors hover:text-[var(--fl-text)]"
                      >
                        <PlusGlyph />
                      </button>
                    ) : (
                      <input
                        autoFocus
                        value={newTag}
                        onChange={(event) => setNewTag(event.target.value)}
                        onBlur={() => setNewTag(null)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") setNewTag(null);
                          if (event.key !== "Enter") return;

                          event.preventDefault();
                          const value = newTag.trim();
                          // Silently ignoring a duplicate is right: the tag the
                          // user wanted is already there.
                          if (value && !tags.includes(value)) update({ tags: [...tags, value] });
                          setNewTag("");
                        }}
                        placeholder="Add a tag…"
                        aria-label="New tag"
                        className="min-w-[6rem] flex-1 bg-transparent text-[12px] text-[var(--fl-text)] outline-none placeholder:text-[var(--fl-muted)]"
                      />
                    )}
                  </div>
                </div>

                {custom.map(([key, value]) => (
                  <div key={key} className="mt-3">
                    <span className="mb-1.5 block text-[12px] text-[var(--fl-muted)]">{key}</span>
                    <div className="flex gap-1">
                      <input
                        value={String(value ?? "")}
                        onChange={(event) => update({ [key]: event.target.value })}
                        className="fl-input min-w-0 flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => update({ [key]: undefined })}
                        title={`Remove ${key}`}
                        aria-label={`Remove ${key}`}
                        className="shrink-0 rounded-lg px-2 text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-danger)]"
                      >
                        <CrossGlyph />
                      </button>
                    </div>
                  </div>
                ))}

                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    const key = newKey.trim();
                    if (key && !(key in frontmatter)) update({ [key]: "" });
                    setNewKey("");
                  }}
                  className="mt-3 flex items-center gap-1.5 rounded-lg border border-dashed border-[var(--fl-border)] px-2.5 py-1.5"
                >
                  <CheckGlyph muted />
                  <input
                    value={newKey}
                    onChange={(event) => setNewKey(event.target.value)}
                    placeholder="Add property"
                    aria-label="New property name"
                    className="min-w-0 flex-1 bg-transparent text-[12.5px] text-[var(--fl-text)] outline-none placeholder:text-[var(--fl-muted)]"
                  />
                  <button
                    type="submit"
                    aria-label="Add property"
                    className="shrink-0 rounded p-0.5 text-[var(--fl-muted)] transition-colors hover:text-[var(--fl-text)]"
                  >
                    <PlusGlyph />
                  </button>
                </form>

                {locked && (
                  <p className="mt-3 text-[11.5px] leading-snug text-[var(--fl-muted)]">
                    {encrypted
                      ? "This note is encrypted, and its properties are sealed inside it. Remove encryption from ⌘K to change them."
                      : "This note is locked. Unlock it from the padlock in the header, or with ⌘⇧L, to change its properties."}
                  </p>
                )}
              </Section>
            </fieldset>

            {/* ── Published ─────────────────────────────────────────────── */}
            {/* Only when the note is public. A row saying "not published" on
                every one of a thousand private notes would be noise about
                nothing; this section appearing at all is the signal. */}
            {published && (
              <Section title="Published">
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-[12.5px] text-[var(--fl-text)]">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--fl-accent)]"
                    />
                    This note is a public page.
                  </p>

                  {published.url ? (
                    <a
                      href={published.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="block break-all font-mono text-[11.5px] text-[var(--fl-accent)] underline underline-offset-2"
                    >
                      {published.url}
                    </a>
                  ) : (
                    /* The page is committed, and GitHub Pages is not serving
                       the repository — so there is a file and no address.
                       Saying which of the two is missing is the difference
                       between a fixable state and a broken one. */
                    <p className="text-[12px] leading-relaxed text-[var(--fl-muted)]">
                      The page is committed, but GitHub Pages is switched off for this repository,
                      so it has no address yet.
                    </p>
                  )}

                  <p className="text-[12px] leading-relaxed text-[var(--fl-muted)]">
                    Publishing again updates it. Unpublishing deletes the page and leaves the note
                    alone.
                  </p>
                </div>
              </Section>
            )}

            {/* ── Actions ───────────────────────────────────────────────── */}
            <Section title="Actions">
              <div className="space-y-1.5">
                {/* Encrypted: the dialog asks whether the words or the sealed
                    text should leave, which a single click here could not. */}
                {encrypted ? (
                  <PanelButton onClick={onExport} icon={<FileGlyph />}>
                    Copy or export…
                  </PanelButton>
                ) : (
                  <>
                    <PanelButton onClick={() => void copyMarkdown()} icon={<CopyGlyph />}>
                      {copied ? "Copied" : "Copy Markdown"}
                    </PanelButton>
                    <PanelButton
                      onClick={() => void runExport("html")}
                      icon={<FileGlyph />}
                      busy={busy === "html"}
                    >
                      Export HTML
                    </PanelButton>
                    <PanelButton
                      onClick={() => void runExport("pdf")}
                      icon={<FileGlyph />}
                      busy={busy === "pdf"}
                    >
                      Export PDF
                    </PanelButton>
                  </>
                )}
                {hasHistory && onPublish && (
                  <PanelButton onClick={onPublish} icon={<ShareGlyph />}>
                    {published ? "Published as a page" : "Publish as a page"}
                  </PanelButton>
                )}
                {/* One way in, not three.
                    Replay and blame each got their own button when they were
                    built, because each had been buried in a tab nobody opened.
                    Three buttons opening three tabs of the same window is the
                    opposite mistake: the panel repeats what the window already
                    shows, and the reader has to decide before they can look.
                    The tabs are labelled and visible, so the choice belongs
                    there — the panel just opens it. The command palette still
                    reaches each tab directly, which costs no space here. */}
                {hasHistory && (
                  <PanelButton onClick={onShowHistory} icon={<HistoryGlyph />}>
                    History, replay &amp; who wrote what
                  </PanelButton>
                )}
                {/* Not gated on there being an open request: the panel's job
                    is partly to say there is not one, and a button that
                    appears only once you already know the answer is a button
                    nobody finds. */}
                {onReview && (
                  <PanelButton onClick={onReview} icon={<ReviewGlyph />}>
                    Review &amp; merge this note
                  </PanelButton>
                )}
                {/* Both of these were reachable only from the command palette,
                    which meant knowing they existed before you could find
                    them. They insert into the note, so they belong beside the
                    other things you can do to it. */}
                {onLinkFile && (
                  <PanelButton onClick={onLinkFile} icon={<FileLinkGlyph />}>
                    Link a file from this repository
                  </PanelButton>
                )}
                {onCapture && (
                  <PanelButton onClick={onCapture} icon={<CaptureGlyph />}>
                    Capture a web page as a source
                  </PanelButton>
                )}
                <button
                  type="button"
                  onClick={onExport}
                  className="w-full px-1 pt-1 text-left text-[12px] text-[var(--fl-muted)] transition-colors hover:text-[var(--fl-text)]"
                >
                  More formats and options…
                </button>
              </div>
            </Section>

            {/* ── Stats ─────────────────────────────────────────────────── */}
            {/* Below the actions, and two to a row.

                It used to be the first thing under the note's properties:
                seven to nine full-width rows, counting characters and images,
                sitting above Copy, Export and Publish. That is the rarely
                wanted thing outranking the frequently used one, and it pushed
                the buttons people came for below the fold of a narrow column.
                Two columns halves what is left. */}
            {stats && (
              <Section title="Stats">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">
                  <Stat
                    label="Words"
                    value={
                      wordLimit
                        ? `${stats.words.toLocaleString()} of ${wordLimit.toLocaleString()}`
                        : stats.words.toLocaleString()
                    }
                    over={wordLimit !== null && stats.words > wordLimit}
                  />
                  <Stat label="Read time" value={`${stats.readingMinutes} min`} />
                  <Stat label="Characters" value={stats.characters.toLocaleString()} />
                  <Stat label="Headings" value={String(stats.headings)} />
                  <Stat label="Links" value={String(stats.links)} />
                  <Stat label="Images" value={String(stats.images)} />
                  {/* Only when there are any: an unbroken row of zeroes is
                      noise, and these are not true of most notes. */}
                  {stats.codeBlocks > 0 && (
                    <Stat label="Code blocks" value={String(stats.codeBlocks)} />
                  )}
                  {stats.diagrams > 0 && <Stat label="Diagrams" value={String(stats.diagrams)} />}
                  {stats.tasks.total > 0 && (
                    <Stat label="Tasks" value={`${stats.tasks.done}/${stats.tasks.total}`} />
                  )}
                </dl>
                <label className="mt-2.5 flex items-center justify-between gap-3 text-[12.5px] text-[var(--fl-muted)]">
                  Word limit
                  <input
                    key={note.id}
                    type="number"
                    min={1}
                    step={50}
                    inputMode="numeric"
                    placeholder="None"
                    defaultValue={wordLimit ?? ""}
                    onBlur={(event) => {
                      const limit = Math.floor(Number(event.target.value));
                      if ((limit > 0 ? limit : null) !== wordLimit)
                        update({ "word-limit": limit > 0 ? limit : undefined });
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                    }}
                    className="w-24 rounded-lg border border-[var(--fl-border)] bg-transparent px-2 py-1 text-right text-[var(--fl-text)]"
                  />
                </label>
                {wordLimit !== null && stats.words > wordLimit && (
                  <p role="status" className="mt-1.5 text-[12px] text-[var(--fl-danger)]">
                    {(stats.words - wordLimit).toLocaleString()} over the limit
                  </p>
                )}
              </Section>
            )}

            {/* ── Links ─────────────────────────────────────────────────── */}
            <Section title="Links">
              <LinksSection note={note} links={links} />
            </Section>

            {/* ── Worth revisiting ───────────────────────────────────────
                Absent until a notebook has notes old enough to have been
                forgotten — an empty "nothing to revisit" is not worth the
                space. */}
            {resurfaced && resurfaced.length > 0 && onOpenNote && (
              <Section title="Worth revisiting">
                <ul className="-mx-2 flex flex-col gap-0.5">
                  {resurfaced.map((item) => (
                    <li key={item.path}>
                      <button
                        type="button"
                        onClick={() => onOpenNote(item.path)}
                        className="block w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[var(--fl-elevated)]"
                      >
                        <span className="block truncate text-[13px] font-medium text-[var(--fl-text)]">
                          {item.title}
                        </span>
                        <span className="block text-[11.5px] text-[var(--fl-muted)]">
                          {item.reason}
                        </span>
                        {item.excerpt && (
                          <span className="mt-0.5 line-clamp-2 block text-[12px] text-[var(--fl-muted)]">
                            {item.excerpt}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {/* ── Freshness ─────────────────────────────────────────────────
                Renders nothing at all for a note with no datable claims and
                no linked files, which is most of them — a permanent "all
                clear" on every page would be a section nobody reads. */}
            {hasFreshnessToReport(
              note.content,
              note.updatedAt ?? null,
              Boolean(workspace && !workspace.isLocal),
            ) && (
              <Section title="Freshness">
                <NoteFreshness
                  content={note.content}
                  updatedAt={note.updatedAt ?? null}
                  repo={workspace && !workspace.isLocal ? workspace.repo : null}
                  onChange={onRewrite}
                  {...(onOpenFile ? { onOpenFile } : {})}
                />
              </Section>
            )}

            {/* ── Outline ───────────────────────────────────────────────── */}
            <Section title="Outline" last>
              {outline.length === 0 ? (
                <p className="text-[12.5px] leading-relaxed text-[var(--fl-muted)]">
                  Add headings to build an outline. Type <span className="font-mono">/</span> and
                  pick Heading 1.
                </p>
              ) : (
                <nav aria-label="Document outline">
                  <ul className="space-y-0.5">
                    {outline.map((heading, index) => (
                      <li key={`${heading.slug}-${index}`}>
                        <a
                          href={`#${heading.slug}`}
                          style={{ paddingLeft: `${(heading.depth - 1) * 0.75}rem` }}
                          className="flex items-center gap-1.5 truncate rounded-lg py-1 pr-2 text-[12.5px] text-[var(--fl-text)] transition-colors hover:bg-[var(--fl-elevated)]"
                        >
                          <span
                            aria-hidden="true"
                            className="shrink-0 text-[11px] text-[var(--fl-muted)]"
                          >
                            {heading.depth === 1 ? "▾" : "•"}
                          </span>
                          <span className="truncate">{heading.text}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}

              <p className="mt-3 truncate font-mono text-[11px] text-[var(--fl-muted)]">
                {note.path}
              </p>
            </Section>
          </>
        )}
      </div>
    </aside>
  );
}

/* ── Pieces ───────────────────────────────────────────────────────────────── */

/**
 * The note's neighbourhood: what it points at, and what points back.
 *
 * Backlinks come first and outgoing links second, which is the opposite of
 * the order they are written in. Outgoing links are already visible — they are
 * in the text a few centimetres to the left. Backlinks are the half you cannot
 * see from the document, and are the only reason to look at this section.
 */
function LinksSection({ note, links }: { note: Note; links: NoteLinks }) {
  // One row a note, however many times it is linked.
  const outgoing = links.outgoing.filter(
    (ref, index, all) =>
      all.findIndex((other) => (other.to ?? other.target) === (ref.to ?? ref.target)) === index,
  );
  const backlinks = links.backlinks.filter(
    (ref, index, all) => all.findIndex((other) => other.from === ref.from) === index,
  );
  const timesFrom = (from: string) => links.backlinks.filter((ref) => ref.from === from).length;

  if (!links.ready) {
    return <p className="text-[12.5px] text-[var(--fl-muted)]">Reading your notes…</p>;
  }

  if (backlinks.length === 0 && outgoing.length === 0) {
    return (
      <p className="text-[12.5px] leading-relaxed text-[var(--fl-muted)]">
        Write <span className="font-mono text-[11.5px]">[[another note]]</span> to link to it. Notes
        that link here will show up in this panel.
      </p>
    );
  }

  return (
    <div className="space-y-3.5">
      {backlinks.length > 0 && (
        <div>
          <LinkGroupLabel>
            {backlinks.length} {backlinks.length === 1 ? "note links here" : "notes link here"}
          </LinkGroupLabel>
          <ul className="space-y-1">
            {backlinks.map((ref, index) => (
              <li key={`${ref.from}-${index}`}>
                <button
                  type="button"
                  onClick={() => links.onOpen(ref.from)}
                  className="block w-full rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-[var(--fl-elevated)]"
                >
                  <span className="block truncate text-[12.5px] text-[var(--fl-text)]">
                    {links.titleFor(ref.from)}
                    {timesFrom(ref.from) > 1 && (
                      <span className="text-[var(--fl-muted)]"> · {timesFrom(ref.from)} times</span>
                    )}
                  </span>
                  {/* The line the link was written on. A backlink without its
                      sentence is a filename, which is rarely enough to know
                      whether it is the one you are looking for. */}
                  {ref.context && (
                    <span className="mt-0.5 block truncate text-[11.5px] leading-relaxed text-[var(--fl-muted)]">
                      {ref.context}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {outgoing.length > 0 && (
        <div>
          <LinkGroupLabel>Links from this note</LinkGroupLabel>
          <ul className="space-y-1">
            {outgoing.map((ref, index) => (
              <li key={`${ref.target}-${index}`}>
                {ref.to ? (
                  <button
                    type="button"
                    onClick={() => links.onOpen(ref.to!)}
                    className="flex w-full items-center gap-1.5 rounded-lg px-1.5 py-1 text-left text-[12.5px] text-[var(--fl-text)] transition-colors hover:bg-[var(--fl-elevated)]"
                  >
                    <span aria-hidden="true" className="shrink-0 text-[var(--fl-muted)]">
                      <LinkGlyph />
                    </span>
                    <span className="truncate">{links.titleFor(ref.to)}</span>
                  </button>
                ) : (
                  // A link to a note that does not exist is not a mistake: it
                  // is how an outline gets written. So it offers to make it
                  // rather than reporting a broken link.
                  <button
                    type="button"
                    onClick={() => links.onCreate(ref.target)}
                    title={`Create ${ref.target}`}
                    className="flex w-full items-center gap-1.5 rounded-lg px-1.5 py-1 text-left text-[12.5px] text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
                  >
                    <span aria-hidden="true" className="shrink-0">
                      <PlusGlyph />
                    </span>
                    <span className="truncate italic">{ref.target}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="sr-only">Links for {note.path}</p>
    </div>
  );
}

function LinkGroupLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-1 px-1.5 text-[11.5px] text-[var(--fl-muted)]">{children}</p>;
}

function Section({
  title,
  children,
  last = false,
}: {
  title: string;
  children: React.ReactNode;
  last?: boolean;
}) {
  return (
    <section className={`px-3 py-3.5 ${last ? "" : "border-b border-[var(--fl-border)]"}`}>
      <h2 className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fl-muted)]">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Stat({ label, value, over = false }: { label: string; value: string; over?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-[var(--fl-muted)]">{label}</dt>
      <dd
        className={`font-medium tabular-nums ${over ? "text-[var(--fl-danger)]" : "text-[var(--fl-text)]"}`}
      >
        {value}
      </dd>
    </div>
  );
}

function PanelButton({
  onClick,
  icon,
  children,
  busy = false,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--fl-border)] px-3 py-2 text-[12.5px] font-medium text-[var(--fl-text)] transition-colors hover:border-[var(--fl-border-strong)] hover:bg-[var(--fl-elevated)] disabled:opacity-50"
    >
      {/* The size is enforced here as well as in each glyph. An `<svg>` with a
          viewBox and no width collapses to nothing in a flex row, which is a
          silent failure — the button still works and simply looks unfinished,
          which is exactly the kind of thing nobody files a bug about. */}
      <span
        aria-hidden="true"
        className="shrink-0 text-[var(--fl-muted)] [&_svg]:h-3.5 [&_svg]:w-3.5"
      >
        {icon}
      </span>
      {busy ? "Working…" : children}
    </button>
  );
}

/* ── Glyphs ───────────────────────────────────────────────────────────────── */

function CheckGlyph({ muted = false }: { muted?: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`h-3.5 w-3.5 shrink-0 ${muted ? "text-[var(--fl-muted)]" : "text-[var(--fl-accent)]"}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m3 8.5 3.5 3.5L13 4.5" />
    </svg>
  );
}

function RefreshGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M13.5 7a5.5 5.5 0 0 0-9.9-3.1M2.5 9a5.5 5.5 0 0 0 9.9 3.1" />
      <path d="M13.5 3.5V7H10M2.5 12.5V9H6" />
    </svg>
  );
}

function PlusGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M8 3.5v9M3.5 8h9" />
    </svg>
  );
}

function CrossGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-3 w-3"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    >
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  );
}

function CopyGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    >
      <rect className="fl-tint" x="5.5" y="5.5" width="8" height="8" rx="1.75" />
      <path d="M10.5 5.5v-1a1.75 1.75 0 0 0-1.75-1.75H4.25A1.75 1.75 0 0 0 2.5 4.5v4.5c0 .97.78 1.75 1.75 1.75h1" />
    </svg>
  );
}

function FileGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    >
      <path
        className="fl-tint"
        d="M9 1.75H4.5A1.75 1.75 0 0 0 2.75 3.5v9c0 .97.78 1.75 1.75 1.75h7a1.75 1.75 0 0 0 1.75-1.75V6z"
      />
      <path d="M9 1.75V6h4.25" />
    </svg>
  );
}

function ShareGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 10.5V2.5M8 2.5 5.25 5.25M8 2.5l2.75 2.75" />
      <path d="M3.25 9.5v3a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1v-3" />
    </svg>
  );
}

function LinkGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <path d="M6.5 9.5a2.75 2.75 0 0 0 4 .25l2-2a2.75 2.75 0 0 0-3.9-3.9l-1.1 1.1" />
      <path d="M9.5 6.5a2.75 2.75 0 0 0-4-.25l-2 2a2.75 2.75 0 0 0 3.9 3.9l1.1-1.1" />
    </svg>
  );
}

/**
 * A page with a link on it — a file, pointed at.
 *
 * Drawn on `FileGlyph`'s outline, deliberately: these two sit in the same
 * column of the same menu, and the file icon that meant "export a file" and
 * the one that meant "link a file" used to be different sizes, different
 * stroke weights and different shapes. The chain link is the only thing that
 * distinguishes them, which is the only thing that differs.
 */
function FileLinkGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        className="fl-tint"
        d="M9 1.75H4.5A1.75 1.75 0 0 0 2.75 3.5v9c0 .97.78 1.75 1.75 1.75h7a1.75 1.75 0 0 0 1.75-1.75V6z"
      />
      <path d="M9 1.75V6h4.25" />
      <path d="M7.1 11.4a1.2 1.2 0 0 0 1.7.1l.9-.9a1.2 1.2 0 0 0-1.7-1.7l-.4.4" />
      <path d="M8.4 10.1a1.2 1.2 0 0 0-1.7-.1l-.9.9a1.2 1.2 0 0 0 1.7 1.7l.4-.4" />
    </svg>
  );
}

/** A bookmark with a clock — a page, kept at a moment. */
function CaptureGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.75 2.75h6.5a1 1 0 0 1 1 1V7" />
      <path d="M3.75 2.75v10.5L6.5 11.2" />
      <circle cx="11" cy="11" r="3" />
      <path d="M11 9.6v1.5l1 .7" />
    </svg>
  );
}

/** Two lines of talk against a document — a review, in miniature. */
/**
 * Two lines of talk against a document — a review, in miniature.
 *
 * It had no size of its own, and the button it sits in did not give it one, so
 * an `<svg>` with a viewBox and no width collapsed to nothing: "Review & merge
 * this note" was the one action in the panel with a blank space where every
 * other row has an icon.
 */
function ReviewGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2.25 3.25h7.5M2.25 5.75h5" />
      <path
        className="fl-tint"
        d="M6.75 8.75h6.5a1 1 0 0 1 1 1v2.75a1 1 0 0 1-1 1H9.5l-2.25 1.5v-1.5h-.5a1 1 0 0 1-1-1V9.75a1 1 0 0 1 1-1Z"
      />
    </svg>
  );
}

function HistoryGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2.75 8a5.25 5.25 0 1 0 1.6-3.78" />
      <path d="M2.5 3v2.75h2.75M8 5v3.25l2 1.25" />
    </svg>
  );
}
