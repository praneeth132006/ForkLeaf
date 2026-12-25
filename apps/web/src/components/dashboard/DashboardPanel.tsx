"use client";

import { tabKeys, tabStop } from "@/lib/tab-keys";
import { gently } from "@/lib/scroll-motion";
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SessionUser, Workspace } from "@forkleaf/types";
import { useLibrary } from "@/hooks/useLibrary";
import { queryIndex, tagCounts, type IndexEntry, type SortKey } from "@/lib/library";
import { signOut } from "@/lib/gateway";
import { postHogReset } from "@/lib/posthog";
import { useTheme } from "@/hooks/useTheme";
import { useIndexView, type IndexView } from "@/hooks/useIndexView";
import { StorageBlocked } from "@/components/StorageBlocked";
import { BootScreen } from "@/components/BootScreen";
import { ForkLeafLogo } from "@/components/Brand";
import { Footer } from "@/components/landing/Footer";
import { explainAccessFailure } from "@/lib/github-help";
import type { SessionResponse } from "@/lib/gateway";
import { PromptDialog, type PromptRequest } from "@/components/PromptDialog";
import { RepoChooser } from "./RepoChooser";
import { EchoesSection } from "./EchoesSection";
import { FolderNav } from "./FolderNav";
import { NoteList, formatWhen } from "./NoteList";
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
 */

/** Rows rendered at once. Enough to fill a screen and scroll a little. */
const PAGE_SIZE = 40;

const VIEWS: { value: IndexView; label: string; hint: string }[] = [
  { value: "list", label: "List", hint: "One row per note, newest first" },
  { value: "tree", label: "Tree", hint: "Folders, as they are in the repository" },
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
  const [theme, , toggleTheme] = useTheme();

  /**
   * The index section, so choosing a repository can bring you to it.
   *
   * Clicking a repository card did select it, and the list below did change —
   * three screens further down, past the stats, the other repositories and the
   * recent notes. From where the card is, nothing appeared to happen at all.
   */
  const indexRef = useRef<HTMLElement | null>(null);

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

  const selectWorkspace = useCallback((workspace: Workspace) => {
    setActiveId(workspace.id);
    setFolder(null);
    setTag(null);
    setQuery("");
    setVisible(PAGE_SIZE);
    indexRef.current?.scrollIntoView({ behavior: gently(), block: "start" });
  }, []);

  const browseFolder = useCallback((next: string | null) => {
    setFolder(next);
    setVisible(PAGE_SIZE);
  }, []);

  const filterTag = useCallback((next: string | null) => {
    setTag(next);
    setVisible(PAGE_SIZE);
  }, []);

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
    (slice: (typeof library.workspaces)[number]) => {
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

  return (
    <div className="flex min-h-screen flex-col bg-[var(--fl-bg)] font-sans text-[var(--fl-text)]">
      <Header
        user={user}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSignOut={handleSignOut}
        githubAvailable={githubAvailable}
      />

      <div className="mx-auto w-full max-w-6xl flex-1 px-6 pb-20 pt-8">
        {library.error && <AccessError info={library.errorInfo} session={library.session} />}

        {/* ── Greeting ─────────────────────────────────────────────────── */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[2rem] font-semibold tracking-tight">
              {user ? `Welcome back, ${user.name?.split(" ")[0] ?? user.login}` : "Your notebook"}
            </h1>
            <p className="mt-1 text-[14.5px] text-[var(--fl-muted)]">
              {library.indexing
                ? `Reading your notes — ${library.totals.read.toLocaleString()} of ${library.totals.notes.toLocaleString()} so far. Counts and search fill in as this runs.`
                : describeLibrary(library.totals.notes, library.workspaces.length)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={newNote}
              disabled={!active}
              className="fl-btn fl-btn-primary !py-2.5 disabled:opacity-40"
            >
              New note
            </button>
            <Link href="/editor" className="fl-btn fl-btn-ghost !py-2.5">
              Open editor
            </Link>
          </div>
        </div>

        {/* ── First run: choose a repository ───────────────────────────── */}
        {firstRun && (
          <div className="mb-10">
            <RepoChooser firstRun onConnect={connect} onSkip={() => setSkippedChoice(true)} />
          </div>
        )}

        {/* ── Stats ────────────────────────────────────────────────────── */}
        <section className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Notes" value={library.totals.notes.toLocaleString()} />
          {/* Word and diagram counts can only come from notes that have been
              read. Saying so is the difference between a number that is filling
              in and a number that appears to be changing on its own. */}
          <Stat
            label="Words"
            value={library.totals.words.toLocaleString()}
            hint={coverage(library.totals.read, library.totals.notes)}
          />
          <Stat
            label="Diagrams"
            value={library.totals.diagrams.toLocaleString()}
            hint={coverage(library.totals.read, library.totals.notes)}
          />
          <Stat
            label="Not backed up"
            value={library.totals.unbacked.toLocaleString()}
            hint={
              library.totals.unbacked === 0
                ? "Everything is on GitHub"
                : "Saved on this device only"
            }
          />
        </section>

        {/* ── Repositories ─────────────────────────────────────────────── */}
        <section className="mb-8">
          <SectionLabel>Repositories</SectionLabel>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {library.workspaces.map((slice) => {
              const selected = active?.workspace.id === slice.workspace.id;
              const words = slice.entries.reduce((total, entry) => total + entry.words, 0);

              return (
                /* The card is a group, not one big button: it holds the
                   disconnect control, and a button cannot contain a button. */
                <div
                  key={slice.workspace.id}
                  className={`relative rounded-xl border transition ${
                    selected
                      ? "border-[var(--fl-accent)] bg-[var(--fl-accent-soft)]"
                      : "border-[var(--fl-border)] bg-[var(--fl-surface)] hover:border-[var(--fl-border-strong)]"
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectWorkspace(slice.workspace)}
                    className="block w-full rounded-xl p-4 pr-11 text-left"
                  >
                    <span className="mb-1 flex items-center gap-2">
                      <span className="truncate font-semibold text-[var(--fl-text)]">
                        {slice.workspace.name}
                      </span>
                      {slice.workspace.isLocal && (
                        <span className="shrink-0 rounded bg-[var(--fl-elevated)] px-1.5 py-0.5 text-[11px] uppercase tracking-wide text-[var(--fl-muted)]">
                          this device
                        </span>
                      )}
                    </span>

                    <span className="block truncate font-mono text-[11.5px] text-[var(--fl-muted)]">
                      {slice.workspace.isLocal
                        ? "Not backed by a repository"
                        : `${slice.workspace.repo.owner}/${slice.workspace.repo.repo}@${slice.workspace.repo.branch}${
                            slice.workspace.repo.directory
                              ? `/${slice.workspace.repo.directory}`
                              : ""
                          }`}
                    </span>

                    <span className="mt-2 block text-[12.5px] text-[var(--fl-muted)]">
                      {slice.entries.length} note{slice.entries.length === 1 ? "" : "s"} ·{" "}
                      {words.toLocaleString()} words
                      {slice.pending > 0 && ` · ${slice.pending} waiting`}
                    </span>

                    {slice.error && (
                      <span className="mt-1.5 block text-[12px] text-[var(--fl-danger)]">
                        {slice.error}
                      </span>
                    )}
                  </button>

                  {/* The on-device workspace has no repository to disconnect
                      from, and is where notes go when there is nowhere else. */}
                  {!slice.workspace.isLocal && (
                    <button
                      type="button"
                      aria-label={`Disconnect ${slice.workspace.name}`}
                      title={`Disconnect ${slice.workspace.name} from this device`}
                      onClick={() => disconnect(slice)}
                      className="absolute right-2 top-2 rounded-lg p-1.5 text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-danger)]"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        className="h-3.5 w-3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      >
                        <path d="M4 4l8 8M12 4l-8 8" />
                      </svg>
                    </button>
                  )}
                </div>
              );
            })}

            {!firstRun && (
              <button
                type="button"
                onClick={() => setAddingRepo((value) => !value)}
                className="rounded-xl border border-dashed border-[var(--fl-border-strong)] p-4 text-left text-sm text-[var(--fl-muted)] transition hover:border-[var(--fl-accent)] hover:text-[var(--fl-text)]"
              >
                <span className="block font-semibold text-[var(--fl-text)]">
                  {addingRepo ? "Close" : "Connect a repository"}
                </span>
                <span className="mt-1 block text-[12.5px]">
                  Use another repo, or a project&rsquo;s docs folder.
                </span>
              </button>
            )}
          </div>

          {addingRepo && !firstRun && (
            <div className="mt-4">
              <RepoChooser onConnect={connect} />
            </div>
          )}
        </section>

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

        {/* ── Recent ───────────────────────────────────────────────────── */}
        {recent.length > 0 && (
          <section className="mb-8">
            <SectionLabel>Pick up where you left off</SectionLabel>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((entry) => (
                <Link
                  key={entry.id}
                  href={editorHref(entry)}
                  className="rounded-xl border border-[var(--fl-border)] bg-[var(--fl-surface)] p-4 transition hover:border-[var(--fl-border-strong)] hover:shadow-[var(--fl-shadow)]"
                >
                  <span className="block truncate font-medium text-[var(--fl-text)]">
                    {entry.title}
                  </span>
                  {entry.excerpt && (
                    <span className="mt-1 block line-clamp-2 text-[13px] leading-relaxed text-[var(--fl-muted)]">
                      {entry.excerpt}
                    </span>
                  )}
                  <span className="mt-2 block text-[12px] text-[var(--fl-muted)]">
                    {formatWhen(entry.updatedAt)}
                  </span>
                </Link>
              ))}
            </div>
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
          <section className="mb-8" aria-label="Fading from memory">
            <SectionLabel>Fading from memory</SectionLabel>
            <p className="-mt-1 mb-3 text-[12.5px] text-[var(--fl-muted)]">
              Notes you came back to before and have not read in a while. An estimate from when you
              last opened them on this device.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {slipping.map(({ item: entry, recall: left, since }) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-[var(--fl-border)] bg-[var(--fl-surface)] p-4"
                  data-testid="fading-note"
                >
                  <span className="block truncate font-medium text-[var(--fl-text)]">
                    {entry.title}
                  </span>
                  <span className="mt-1 flex items-center gap-2 text-[12px] text-[var(--fl-muted)]">
                    <span
                      className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--fl-elevated)]"
                      aria-hidden="true"
                    >
                      <span
                        className="block h-full bg-[var(--fl-accent)]"
                        style={{ width: `${Math.round(left * 100)}%` }}
                      />
                    </span>
                    {left < 0.05 ? "Mostly forgotten" : `About ${Math.round(left * 100)}% left`} ·
                    read {since} days ago
                  </span>
                  <span className="mt-3 flex gap-2 text-[12.5px]">
                    <Link
                      href={editorHref(entry)}
                      className="rounded-lg border border-[var(--fl-border)] px-2.5 py-1 text-[var(--fl-text)] hover:bg-[var(--fl-elevated)]"
                    >
                      Reread
                    </Link>
                    <Link
                      href={`${editorHref(entry)}&then=explain`}
                      className="rounded-lg px-2.5 py-1 text-[var(--fl-muted)] hover:text-[var(--fl-text)]"
                    >
                      Test myself
                    </Link>
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── The index ────────────────────────────────────────────────── */}
        <section ref={indexRef} className="scroll-mt-20">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <SectionLabel className="!mb-0">
              {/* The on-device workspace is already named as a place, so
                  "all notes in On this device" would read twice over. */}
              {!active || active.workspace.isLocal
                ? "All notes on this device"
                : `All notes in ${active.workspace.name}`}
            </SectionLabel>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="tablist"
                onKeyDown={tabKeys}
                aria-label="How to show the notes"
                className="flex shrink-0 rounded-lg border border-[var(--fl-border)] p-0.5"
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
                    className={`rounded-[6px] px-2.5 py-1 text-[12.5px] font-medium transition-colors ${
                      view === option.value
                        ? "bg-[var(--fl-accent)] text-[var(--fl-accent-contrast)]"
                        : "text-[var(--fl-muted)] hover:text-[var(--fl-text)]"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisible(PAGE_SIZE);
                }}
                placeholder="Search your notes…"
                aria-label="Search notes"
                className="fl-input w-56"
              />
              <label
                className="flex items-center gap-1.5 text-[12px] text-[var(--fl-muted)]"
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
              <label className="sr-only" htmlFor="dashboard-sort">
                Sort notes
              </label>
              <select
                id="dashboard-sort"
                // The tree is ordered by the repository's own structure, so a
                // sort key would have nothing to act on.
                disabled={view === "tree"}
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value as SortKey);
                  setVisible(PAGE_SIZE);
                }}
                className="fl-input !py-2 text-sm"
              >
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <FolderNav
            entries={entries}
            folder={folder}
            onFolder={browseFolder}
            tags={tags}
            tag={tag}
            onTag={filterTag}
            showAllTags={showAllTags}
            onToggleTags={() => setShowAllTags((value) => !value)}
          />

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
  theme,
  onToggleTheme,
  onSignOut,
  githubAvailable,
}: {
  user: SessionUser | null;
  theme: string;
  onToggleTheme: () => void;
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
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>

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
                className="fl-btn fl-btn-ghost !py-2 !text-sm"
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

function SectionLabel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <h2
      className={`mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--fl-muted)] ${className}`}
    >
      {children}
    </h2>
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

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-[var(--fl-border)] bg-[var(--fl-surface)] p-4">
      <p className="text-2xl font-semibold tracking-tight text-[var(--fl-text)]">{value}</p>
      <p className="mt-0.5 text-[13px] text-[var(--fl-muted)]">{label}</p>
      {hint && <p className="mt-0.5 text-[11.5px] text-[var(--fl-muted)]">{hint}</p>}
    </div>
  );
}

/** "all 155 read" / "120 of 155 read" — never silent about what is missing. */
function coverage(read: number, total: number): string {
  if (total === 0) return "";
  if (total === 1) return read >= 1 ? "from the one note" : "from 0 of 1 note read so far";
  if (read >= total) return `from all ${total.toLocaleString()} notes`;
  return `from ${read.toLocaleString()} of ${total.toLocaleString()} notes read so far`;
}

function describeLibrary(notes: number, repositories: number): string {
  if (notes === 0) return "Nothing written yet — start with a note.";
  return `${notes.toLocaleString()} note${notes === 1 ? "" : "s"} across ${repositories} ${
    repositories === 1 ? "workspace" : "workspaces"
  }.`;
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
