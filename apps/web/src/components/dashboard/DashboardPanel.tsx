"use client";

import { tabKeys, tabStop } from "@/lib/tab-keys";
import { gently } from "@/lib/scroll-motion";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "@/components/Link";
import { useRouter } from "next/navigation";
import type { SessionUser, Workspace } from "@forkleaf/types";
import { useLibrary, type LibraryWorkspace } from "@/hooks/useLibrary";
import { folderTrail, queryIndex, tagCounts, type IndexEntry, type SortKey } from "@/lib/library";
import { signOut } from "@/lib/gateway";
import { postHogReset } from "@/lib/posthog";
import { useIndexView, type IndexView } from "@/hooks/useIndexView";
import { StorageBlocked } from "@/components/StorageBlocked";
import { BootScreen } from "@/components/BootScreen";
import { ForkLeafLogo } from "@/components/Brand";
import { HeaderIcon } from "@/components/editor/HeaderIcons";
import { ThemeToggle } from "@/components/landing/ThemeToggle";
import { Footer } from "@/components/landing/Footer";
import { explainAccessFailure } from "@/lib/github-help";
import type { SessionResponse } from "@/lib/gateway";
import { PromptDialog, type PromptRequest } from "@/components/PromptDialog";
import { RepoChooser } from "./RepoChooser";
import { EchoesSection } from "./EchoesSection";
import { LibraryRail } from "./LibraryRail";
import { NoteList } from "./NoteList";
import { RecentCommits } from "./RecentCommits";
import { SectionTitle } from "./SectionTitle";
import { NoteTree } from "./NoteTree";
import { NoteGrid } from "./NoteGrid";
import { PublishedPages } from "./PublishedPages";
import { usePublishedPages } from "@/hooks/usePublishedPages";
import { MEMORY_KEY, fading, parseVisits } from "@/lib/note-memory";
import { dateStamp } from "@/lib/templates";
import { track } from "@/lib/firebase/analytics";

/**
 * The dashboard.
 *
 * Signing in used to drop straight into an empty editor, in a repository the
 * app had just created without asking, with no way to see what was in it other
 * than scrolling a sidebar of filenames. This is the screen that was missing:
 * which repositories are connected, what is in them, and a way into any note in
 * one click — with the repository choice made here rather than assumed.
 *
 * Notebooks and folders are down the left; search is first on the right. What
 * the page offers unasked — recent notes, echoes, fading ones — steps aside as
 * soon as a search, folder or tag says what is wanted.
 */

/** Rows rendered at once. Enough to fill a screen and scroll a little. */
const PAGE_SIZE = 40;

/** The bar that stays at the top of the page, in pixels. */
const HEADER_HEIGHT = 64;

const VIEWS: { value: IndexView; label: string; hint: string }[] = [
  { value: "tree", label: "Tree", hint: "Folders, as they are in the repository" },
  { value: "list", label: "List", hint: "One row per note, newest first" },
  { value: "grid", label: "Cards", hint: "Larger cards showing the opening lines" },
];

const SORTS: { value: SortKey; label: string }[] = [
  { value: "recent", label: "Recently edited" },
  { value: "title", label: "Title" },
  { value: "path", label: "Path" },
  { value: "words", label: "Longest" },
];

export function DashboardPanel({
  user,
  githubAvailable,
}: {
  user: SessionUser | null;
  githubAvailable: boolean;
}) {
  const library = useLibrary();
  const router = useRouter();

  /** The places a click in the rail can lead to. */
  const chooserRef = useRef<HTMLDivElement | null>(null);
  const notesRef = useRef<HTMLElement | null>(null);
  /** Where the last click leads. A new object each time, so a repeat counts. */
  const [landing, setLanding] = useState<{ on: "notes" | "chooser" } | null>(null);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("recent");
  // Remembered across visits: a view preference is not a per-session choice.
  const [view, chooseView] = useIndexView();
  const [showAllTags, setShowAllTags] = useState(false);
  // How many rows of the index are on screen. A repository of a few hundred
  // notes rendered every one of them into the DOM, which is both slow and an
  // invitation to scroll rather than to search.
  const [visible, setVisible] = useState(PAGE_SIZE);
  /** The rail is behind a button where it does not fit beside the notes. */
  const [railOpen, setRailOpen] = useState(false);
  const [addingRepo, setAddingRepo] = useState(false);
  const [skippedChoice, setSkippedChoice] = useState(false);
  const [prompt, setPrompt] = useState<PromptRequest | null>(null);

  // Which repository the list is showing. Defaults to the first one, which is
  // the most recently opened connected repo.
  const active =
    library.workspaces.find((slice) => slice.workspace.id === activeId) ?? library.workspaces[0];

  // Memoised so the derived indexes below do not recompute on every render:
  // `active?.entries ?? []` is a fresh array each time.
  const entries = useMemo(() => active?.entries ?? [], [active]);

  // Which of this repository's notes are public. Read here rather than in the
  // editor alone: "which of my notes have I published" is a question about the
  // library, and the dashboard is where the library is.
  const published = usePublishedPages(active?.workspace ?? null);

  /**
   * Full-text hits for the current query.
   *
   * `library.searchVersion` is the dependency that matters: the index is a
   * mutable object filled in by a background read, so nothing else here
   * changes when it gains a thousand notes. Without it the first search of a
   * freshly connected repository would be answered from an empty index and
   * never revisited.
   */
  const textHits = useMemo(() => {
    const needle = query.trim();
    if (!needle || !active) return [];
    return library.searchText(needle, active.workspace.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, active?.workspace.id, library.searchVersion, library.searchText]);

  /**
   * Search by meaning: on request, or on its own when no note contains the
   * words typed — a blank result list is the moment a reader most needs
   * "these are about the same thing".
   */
  const [byMeaning, setByMeaning] = useState(false);
  const meaningHits = useMemo(() => {
    const needle = query.trim();
    if (!needle || !active || (!byMeaning && textHits.length > 0)) return [];
    return library.searchMeaning(needle, active.workspace.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, active?.workspace.id, byMeaning, textHits.length, library.searchMeaning]);
  const meaningFallback = !byMeaning && textHits.length === 0 && meaningHits.length > 0;

  const textScores = useMemo(() => {
    const scores = new Map(textHits.map((hit) => [hit.id, hit.score] as const));
    // Meaning ranks below a note that has the words, and among the rest by
    // how close it is.
    for (const hit of meaningHits) {
      if (!scores.has(hit.id)) scores.set(hit.id, hit.score * 5);
    }
    return scores;
  }, [textHits, meaningHits]);

  /** The matching line from each note, shown in place of its opening prose. */
  const snippets = useMemo(
    () =>
      new Map(
        textHits
          .filter((hit) => hit.snippet !== null)
          .map((hit) => [hit.id, hit.snippet!] as const),
      ),
    [textHits],
  );

  const results = useMemo(
    () => queryIndex(entries, { query, folder, tag, sort, textScores }),
    [entries, query, folder, tag, sort, textScores],
  );

  const tags = useMemo(() => tagCounts(entries), [entries]);

  // Only the visible slice is rendered; every change to the filters resets it.
  const page = useMemo(() => results.slice(0, visible), [results, visible]);

  /**
   * Notes fading from memory, from this device's record of visits. The server
   * has no localStorage, so it renders none and the browser fills them in.
   */
  const visitsRaw = useSyncExternalStore(subscribeToStorage, readVisitsRaw, noVisits);
  const visits = useMemo(() => parseVisits(visitsRaw), [visitsRaw]);
  const slipping = useMemo(
    () => fading(entries, (entry) => entry.id, visits, dateStamp(new Date())),
    [entries, visits],
  );

  /** The active notebook's notes as text, for Echoes. Re-read as the index fills. */
  const echoSources = useMemo(
    () => (active ? library.documents(active.workspace.id) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active?.workspace.id, library.searchVersion, library.documents],
  );

  const recent = useMemo(
    () =>
      queryIndex(entries, { sort: "recent" })
        .filter((entry) => entry.updatedAt)
        .slice(0, 5),
    [entries],
  );

  const emptyMessage =
    entries.length === 0
      ? "Nothing here yet. Create your first note and it saves to this device instantly, and to GitHub as soon as a repository is connected."
      : "No notes match that search.";

  const editorHref = useCallback(
    (entry: IndexEntry) =>
      `/editor?ws=${encodeURIComponent(entry.workspaceId)}&note=${encodeURIComponent(entry.path)}`,
    [],
  );

  /**
   * Once the page has been redrawn for a click, go to what was asked for.
   *
   * After, not during: the click also closes the repository chooser and folds
   * away what the page offers unasked, both of which move the notes. Somewhere
   * already in the upper half of the screen stays put, so walking down the
   * folders does not shift the page at every step.
   */
  useEffect(() => {
    const place = landing?.on === "chooser" ? chooserRef.current : notesRef.current;
    if (!landing || !place) return;
    const { top } = place.getBoundingClientRect();
    if (top < HEADER_HEIGHT || top > window.innerHeight / 2) {
      place.scrollIntoView({ behavior: gently(), block: "start" });
    }
  }, [landing]);

  /** After choosing a notebook, folder or tag: its notes, with nothing above them. */
  const showNotes = useCallback(() => {
    setVisible(PAGE_SIZE);
    setRailOpen(false);
    setAddingRepo(false);
    setLanding({ on: "notes" });
  }, []);

  const selectWorkspace = useCallback(
    (slice: LibraryWorkspace) => {
      setActiveId(slice.workspace.id);
      setFolder(null);
      setTag(null);
      setQuery("");
      showNotes();
    },
    [showNotes],
  );

  const browseFolder = useCallback(
    (next: string | null) => {
      setFolder(next);
      showNotes();
    },
    [showNotes],
  );

  const filterTag = useCallback(
    (next: string | null) => {
      setTag(next);
      showNotes();
    },
    [showNotes],
  );

  // Connecting a repository is asking to write in it, so it opens straight in
  // the editor rather than leaving the person on the dashboard to find it.
  const connect = useCallback(
    async (workspace: Workspace) => {
      const connected = await library.addWorkspace(workspace, { refresh: false });
      track("repo_connected");
      router.push(`/editor?ws=${encodeURIComponent(connected.id)}`);
    },
    [library, router],
  );

  const disconnect = useCallback(
    (slice: LibraryWorkspace) => {
      const unpushed = slice.pending;

      setPrompt({
        title: "Disconnect repository",
        label: "",
        destructive: true,
        confirmLabel: "Disconnect",
        body:
          `“${slice.workspace.name}” will be removed from this device. The repository on GitHub is ` +
          `not touched — everything pushed to it stays there, and connecting it again brings it all back.` +
          (unpushed > 0
            ? ` ${unpushed} change${unpushed === 1 ? "" : "s"} here ${
                unpushed === 1 ? "has" : "have"
              } not been pushed yet, and will be lost.`
            : ""),
        onConfirm: async () => {
          await library.removeWorkspace(slice.workspace.id);
          // The card that was selected is gone; fall back to whatever is left
          // rather than leaving the index pointed at nothing.
          setActiveId((current) => (current === slice.workspace.id ? null : current));
        },
      });
    },
    [library],
  );

  const newNote = useCallback(() => {
    if (!active) return;

    setPrompt({
      title: "New note",
      label: "Title",
      initialValue: "Untitled note",
      confirmLabel: "Create",
      body: `Created in ${active.workspace.name}${folder ? ` under ${folder}/` : ""}.`,
      onConfirm: async (value) => {
        const note = await library.createNote(
          value || "Untitled note",
          active.workspace,
          folder ?? "",
        );
        if (note) {
          track("note_created", { source: "dashboard" });
          router.push(
            `/editor?ws=${encodeURIComponent(note.workspaceId)}&note=${encodeURIComponent(note.path)}`,
          );
        }
      },
    });
  }, [active, folder, library, router]);

  const handleSignOut = useCallback(async () => {
    // Forgotten before the session goes, so the next person on this
    // browser is not attributed to the one who just left.
    postHogReset();
    await signOut();
    router.push("/");
    router.refresh();
  }, [router]);

  // ── Loading ─────────────────────────────────────────────────────────────
  // The library cannot be read while another tab holds the database, and an
  // empty dashboard would read as "you have no notes".
  if (library.storage === "blocked") return <StorageBlocked />;

  if (!library.ready) return <BootScreen message="Reading your library…" />;

  const firstRun = library.needsRepoChoice && !skippedChoice;
  const narrowed = query.trim().length > 0 || folder !== null || tag !== null;
  const { notes, words, diagrams, read, unbacked } = library.totals;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--fl-bg)] font-sans text-[var(--fl-text)]">
      <Header user={user} onSignOut={handleSignOut} githubAvailable={githubAvailable} />

      <div className="mx-auto w-full max-w-6xl flex-1 px-6 pb-24 pt-10 sm:pt-14">
        {library.error && <AccessError info={library.errorInfo} session={library.session} />}

        {/* ── Greeting ─────────────────────────────────────────────────── */}
        <div className="mb-10 flex flex-wrap items-end justify-between gap-x-6 gap-y-5 sm:mb-14">
          <div className="min-w-0">
            <h1 className="text-[2rem] font-semibold leading-tight sm:text-[2.5rem]">
              {user ? `Welcome back, ${user.name?.split(" ")[0] ?? user.login}` : "Your notebook"}
            </h1>
            {library.indexing ? (
              <p className="mt-2 text-[15px] text-[var(--fl-muted)]">
                Reading your notes: {read.toLocaleString()} of {notes.toLocaleString()} so far.
                Counts and search fill in as this runs.
              </p>
            ) : notes === 0 ? (
              <p className="mt-2 text-[15px] text-[var(--fl-muted)]">
                Nothing written yet. Start with a note.
              </p>
            ) : (
              <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-[var(--fl-muted)]">
                <Figure value={notes} one="note" many="notes" />
                {/* Words and diagrams can only come from notes that have been
                    read, so a count that is short of some says so. */}
                <Figure
                  value={words}
                  one="word"
                  many="words"
                  {...(read < notes ? { note: `in the ${read.toLocaleString()} read so far` } : {})}
                />
                {diagrams > 0 && <Figure value={diagrams} one="diagram" many="diagrams" />}
                <li className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      unbacked === 0 ? "bg-[var(--fl-ok)]" : "bg-[var(--fl-warn)]"
                    }`}
                  />
                  {unbacked === 0
                    ? "Everything is on GitHub"
                    : `${unbacked.toLocaleString()} saved on this device only`}
                </li>
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/editor" className="fl-btn fl-btn-ghost">
              Open editor
            </Link>
            <button
              type="button"
              onClick={newNote}
              disabled={!active}
              className="fl-btn fl-btn-primary disabled:opacity-40"
            >
              New note
            </button>
          </div>
        </div>

        {/* ── First run: choose a repository ───────────────────────────── */}
        {firstRun && (
          <div className="mb-10">
            <RepoChooser firstRun onConnect={connect} onSkip={() => setSkippedChoice(true)} />
          </div>
        )}

        <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-14">
          {/* ── Notebooks, folders and tags ────────────────────────────── */}
          <aside className="mb-6 lg:mb-0">
            <button
              type="button"
              onClick={() => setRailOpen((open) => !open)}
              aria-expanded={railOpen}
              aria-controls="library-rail"
              className="flex w-full items-center gap-2.5 rounded-xl border border-[var(--fl-border)] px-4 py-3 text-left text-[15px] lg:hidden"
            >
              <HeaderIcon name="folder" />
              <span className="min-w-0 flex-1 truncate font-medium">
                {folder?.split("/").pop() ?? active?.workspace.name ?? "Notebooks"}
              </span>
              <svg
                viewBox="0 0 16 16"
                aria-hidden="true"
                className={`h-4 w-4 text-[var(--fl-muted)] transition-transform ${railOpen ? "rotate-180" : ""}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m4 6 4 4 4-4" />
              </svg>
            </button>
            <div
              id="library-rail"
              className={`${railOpen ? "mt-4" : "hidden"} lg:sticky lg:top-24 lg:mt-0 lg:-ml-2 lg:block lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto lg:pb-4`}
            >
              <LibraryRail
                workspaces={library.workspaces}
                active={active}
                folder={folder}
                onWorkspace={selectWorkspace}
                onFolder={browseFolder}
                onDisconnect={disconnect}
                onConnect={
                  firstRun
                    ? undefined
                    : () => {
                        setAddingRepo(!addingRepo);
                        setRailOpen(false);
                        if (!addingRepo) setLanding({ on: "chooser" });
                      }
                }
                connecting={addingRepo}
                tags={tags}
                tag={tag}
                onTag={filterTag}
                showAllTags={showAllTags}
                onToggleTags={() => setShowAllTags((value) => !value)}
              />
            </div>
          </aside>

          <div className="min-w-0">
            {addingRepo && !firstRun && (
              <div ref={chooserRef} className="mb-10 scroll-mt-24">
                <RepoChooser onConnect={connect} />
                <button
                  type="button"
                  onClick={() => setAddingRepo(false)}
                  className="fl-btn fl-btn-ghost mt-3 !py-2 !text-[13px]"
                >
                  Close
                </button>
              </div>
            )}

            {/* ── Search ─────────────────────────────────────────────── */}
            <div className="relative mb-10">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--fl-muted)]">
                <HeaderIcon name="search" className="h-5 w-5" />
              </span>
              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisible(PAGE_SIZE);
                }}
                placeholder="Search your notes…"
                aria-label="Search notes"
                className="fl-input !rounded-xl !py-3.5 !pl-12 !pr-32 !text-[16px]"
              />
              <label
                className="absolute right-4 top-1/2 flex -translate-y-1/2 cursor-pointer items-center gap-1.5 text-[13px] text-[var(--fl-muted)]"
                title="Also find notes about the same thing in other words — learned from your own notes, on this device"
              >
                <input
                  type="checkbox"
                  checked={byMeaning}
                  onChange={(event) => setByMeaning(event.target.checked)}
                  className="accent-[var(--fl-accent)]"
                />
                By meaning
              </label>
            </div>

            {!narrowed && (
              <>
                {/* ── Recent ─────────────────────────────────────────── */}
                {recent.length > 0 && (
                  <section className="mb-14">
                    <SectionTitle>Pick up where you left off</SectionTitle>
                    <RecentCommits entries={recent} editorHref={editorHref} />
                  </section>
                )}

                {/* ── Echoes ───────────────────────────────────────────────────── */}
                <EchoesSection
                  sources={echoSources}
                  today={dateStamp(new Date())}
                  hrefFor={(source) =>
                    `/editor?ws=${encodeURIComponent(active?.workspace.id ?? "")}&note=${encodeURIComponent(source.path)}`
                  }
                />

                {/* ── Fading ───────────────────────────────────────────────────── */}
                {slipping.length > 0 && (
                  <section className="mb-14" aria-label="Fading from memory">
                    <SectionTitle note="Notes you came back to before and have not read in a while. An estimate from when you last opened them on this device.">
                      Fading from memory
                    </SectionTitle>
                    <ul className="divide-y divide-[var(--fl-border)] border-y border-[var(--fl-border)]">
                      {slipping.map(({ item: entry, recall: left, since }) => (
                        <li
                          key={entry.id}
                          className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3"
                          data-testid="fading-note"
                        >
                          <span className="min-w-[min(100%,14rem)] flex-1">
                            <span className="block truncate text-[15px] font-medium">
                              {entry.title}
                            </span>
                            <span className="mt-1 flex items-center gap-2 text-[12.5px] text-[var(--fl-muted)]">
                              <span
                                className="h-1 w-14 shrink-0 overflow-hidden rounded-full bg-[var(--fl-border)]"
                                aria-hidden="true"
                              >
                                <span
                                  className="block h-full bg-[var(--fl-accent)]"
                                  style={{ width: `${Math.round(left * 100)}%` }}
                                />
                              </span>
                              {left < 0.05
                                ? "Mostly forgotten"
                                : `About ${Math.round(left * 100)}% left`}{" "}
                              · read {since} days ago
                            </span>
                          </span>
                          <span className="flex gap-1 text-[13px] font-medium">
                            <Link
                              href={editorHref(entry)}
                              className="rounded-lg px-2.5 py-1.5 text-[var(--fl-accent)] hover:bg-[var(--fl-accent-soft)]"
                            >
                              Reread
                            </Link>
                            <Link
                              href={`${editorHref(entry)}&then=explain`}
                              className="rounded-lg px-2.5 py-1.5 text-[var(--fl-muted)] hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
                            >
                              Test myself
                            </Link>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* ── Published pages ──────────────────────────────────────────── */}
                {active && !active.workspace.isLocal && (
                  <PublishedPages
                    workspace={active.workspace}
                    state={published}
                    confirm={(request) =>
                      setPrompt({
                        title: request.title,
                        label: "",
                        destructive: true,
                        confirmLabel: "Unpublish",
                        body: request.body,
                        onConfirm: request.onConfirm,
                      })
                    }
                  />
                )}
              </>
            )}

            {/* ── The index ────────────────────────────────────────────────── */}
            <section ref={notesRef} aria-labelledby="notes-heading" className="scroll-mt-24">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <h2
                  id="notes-heading"
                  className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[17px] font-semibold"
                >
                  {folder === null ? (
                    "All notes"
                  ) : (
                    <button
                      type="button"
                      onClick={() => browseFolder(null)}
                      className="font-normal text-[var(--fl-muted)] hover:text-[var(--fl-text)]"
                    >
                      All notes
                    </button>
                  )}
                  {folderTrail(folder).map((step) => (
                    <span key={step.path} className="flex min-w-0 items-center gap-1.5">
                      <span aria-hidden="true" className="font-normal text-[var(--fl-muted)]">
                        /
                      </span>
                      {step.path === folder ? (
                        <span className="truncate">{step.name}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => browseFolder(step.path)}
                          className="truncate font-normal text-[var(--fl-muted)] hover:text-[var(--fl-text)]"
                        >
                          {step.name}
                        </button>
                      )}
                    </span>
                  ))}
                  {tag !== null && (
                    <button
                      type="button"
                      onClick={() => filterTag(null)}
                      aria-label={`Stop filtering by #${tag}`}
                      className="ml-1 rounded-lg bg-[var(--fl-accent-soft)] px-2 py-0.5 text-[13px] font-medium text-[var(--fl-accent)]"
                    >
                      #{tag} ×
                    </button>
                  )}
                  <span className="ml-1 text-[13px] font-normal tabular-nums text-[var(--fl-muted)]">
                    {results.length.toLocaleString()}
                  </span>
                </h2>

                <div className="flex items-center gap-2">
                  <div
                    role="tablist"
                    onKeyDown={tabKeys}
                    aria-label="How to show the notes"
                    className="flex shrink-0 rounded-[10px] bg-[var(--fl-elevated)] p-0.5"
                  >
                    {VIEWS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        role="tab"
                        aria-selected={view === option.value}
                        tabIndex={tabStop(view === option.value)}
                        title={option.hint}
                        onClick={() => chooseView(option.value)}
                        className={`rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                          view === option.value
                            ? "bg-[var(--fl-surface)] text-[var(--fl-text)] shadow-sm"
                            : "text-[var(--fl-muted)] hover:text-[var(--fl-text)]"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  {/* The tree is in the repository's own order, so there is
                      nothing for a sort to act on. */}
                  {view !== "tree" && (
                    <select
                      aria-label="Sort notes"
                      value={sort}
                      onChange={(event) => {
                        setSort(event.target.value as SortKey);
                        setVisible(PAGE_SIZE);
                      }}
                      className="fl-input !w-auto !border-transparent !bg-transparent !text-[13px]"
                    >
                      {SORTS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {meaningFallback && (
                <p role="status" className="mb-2 text-[12.5px] text-[var(--fl-muted)]">
                  No note contains those words. These are the closest in meaning, going by how your
                  notes use them.
                </p>
              )}

              {view === "list" && (
                <NoteList
                  entries={page}
                  editorHref={editorHref}
                  emptyMessage={emptyMessage}
                  snippets={snippets}
                />
              )}

              {view === "grid" && (
                <NoteGrid
                  entries={page}
                  editorHref={editorHref}
                  emptyMessage={emptyMessage}
                  snippets={snippets}
                />
              )}

              {/* The tree draws every match rather than a page of them: a folder
              showing 3 of its 11 notes, with a "show 40 more" button below the
              whole tree, would be a lie about what is in the repository. */}
              {view === "tree" && (
                <NoteTree
                  entries={results}
                  editorHref={editorHref}
                  emptyMessage={emptyMessage}
                  expandAll={query.trim().length > 0 || tag !== null}
                  within={folder}
                />
              )}

              {view !== "tree" && results.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[12.5px] text-[var(--fl-muted)]">
                    Showing {page.length.toLocaleString()} of {results.length.toLocaleString()}
                    {results.length === entries.length
                      ? ""
                      : ` matching note${results.length === 1 ? "" : "s"}`}
                    {library.indexing ? " — still reading, so search will get better." : ""}
                  </p>

                  {page.length < results.length && (
                    <button
                      type="button"
                      onClick={() => setVisible((count) => count + PAGE_SIZE)}
                      className="fl-btn fl-btn-ghost !py-1.5 !text-[13px]"
                    >
                      Show {Math.min(PAGE_SIZE, results.length - page.length)} more
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      {/* The same footer every other page has.

          The dashboard is where signing in lands, and it was the one page with
          no way out to the documentation, the licence, the privacy page or the
          source — the things somebody deciding whether to trust an app with
          their notes goes looking for. */}
      <Footer />

      {prompt && <PromptDialog request={prompt} onClose={() => setPrompt(null)} />}
    </div>
  );
}

// ─── Pieces ─────────────────────────────────────────────────────────────────

function Header({
  user,
  onSignOut,
  githubAvailable,
}: {
  user: SessionUser | null;
  onSignOut: () => void;
  githubAvailable: boolean;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--fl-border)] bg-[var(--fl-bg)]/85 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-3">
        <Link href="/" className="text-[var(--fl-text)]">
          <ForkLeafLogo textClassName="text-[1.0625rem]" />
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          {user ? (
            <>
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-[var(--fl-elevated)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={user.avatarUrl}
                  alt=""
                  width={24}
                  height={24}
                  className="h-6 w-6 rounded-full"
                />
                <span className="hidden text-sm text-[var(--fl-text)] sm:inline">{user.login}</span>
              </Link>
              <button
                type="button"
                onClick={onSignOut}
                className="rounded-lg px-3 py-2 text-sm text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
              >
                Sign out
              </button>
            </>
          ) : (
            githubAvailable && (
              <a href="/sign-in" className="fl-btn fl-btn-primary !py-2 !text-sm">
                Sign in with GitHub
              </a>
            )
          )}
        </div>
      </div>
    </header>
  );
}

/**
 * A failure from GitHub, explained.
 *
 * The old banner printed whatever GitHub said — "Not Found" — which for the
 * most common cause is actively misleading: a private repository is genuinely
 * invisible to a public-only token, and the person reading it is looking at
 * that repository in another tab. What they need is the reason and the steps,
 * so both are here, along with the one link that ends it.
 */
function AccessError({
  info,
  session,
}: {
  info: { code?: string; status?: number; message: string } | null;
  session: SessionResponse | null;
}) {
  const problem = explainAccessFailure(info, session);

  return (
    <div
      role="alert"
      className="mb-6 rounded-xl border border-[var(--fl-danger)]/30 bg-[var(--fl-danger)]/8 px-4 py-3.5"
    >
      <p className="text-sm font-medium text-[var(--fl-danger)]">{problem.summary}</p>

      <ol className="mt-2 space-y-1 text-[13.5px] text-[var(--fl-muted)]">
        {problem.steps.map((step, index) => (
          <li key={step} className="flex gap-2">
            <span className="shrink-0 tabular-nums">{index + 1}.</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      {problem.action && (
        <a
          href={problem.action.href}
          {...(problem.action.href.startsWith("http")
            ? { target: "_blank", rel: "noopener noreferrer" }
            : {})}
          className="fl-btn fl-btn-ghost mt-3 !py-1.5 !text-[13px]"
        >
          {problem.action.label}
        </a>
      )}

      {info?.message && (
        <p className="mt-2 text-[11.5px] text-[var(--fl-muted)]">GitHub said: {info.message}</p>
      )}
    </div>
  );
}

/** One count in the line under the greeting. */
function Figure({
  value,
  one,
  many,
  note,
}: {
  value: number;
  one: string;
  many: string;
  note?: string;
}) {
  return (
    <li>
      <span className="font-medium tabular-nums text-[var(--fl-text)]">
        {value.toLocaleString()}
      </span>{" "}
      {value === 1 ? one : many}
      {note && ` ${note}`}
    </li>
  );
}

function subscribeToStorage(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readVisitsRaw(): string | null {
  try {
    return window.localStorage.getItem(MEMORY_KEY);
  } catch {
    return null;
  }
}

const noVisits = () => null;
