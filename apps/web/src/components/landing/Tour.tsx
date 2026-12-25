import React from "react";
import Link from "next/link";
import { HeroVideo } from "./HeroVideo";
import { ForkTree, type TreeName } from "./ForkTree";
import { SectionLink } from "./SectionLink";
import {
  ConflictArt,
  DiagramArt,
  ExportArt,
  FlashcardArt,
  FreshnessArt,
  LinksArt,
  McpArt,
  OfflineArt,
  PublishArt,
  RecallArt,
  RepoWindowArt,
  SearchArt,
} from "./LandingArt";

/**
 * The tour: everything ForkLeaf is for, as four jobs.
 *
 * The page used to argue in a dozen unrelated feature cards, each with its own
 * paragraph, and a reader had no way to tell how they fitted together or how
 * much was left to read. It is one system now. An index right under the hero
 * names the four jobs, and each job is a chapter made of the same parts: a
 * short title, one line, the pictures that prove it, and six capabilities with
 * a few words each. The pictures lie on a blue plate with a fork graph of the
 * chapter's own, and the parts are arranged two ways, turn about, so four
 * chapters read as a sequence rather than one block repeated.
 *
 * Every capability named here exists in the repository today. The complete
 * list is the toolkit section further down.
 *
 * The walkthrough sits beside the index, not in the hero, where it made the
 * first screen offer two demonstrations of the same thing.
 */

/** The ForkLeaf walkthrough, https://youtu.be/FG-poOJ7bHI. */
const TOUR_VIDEO_ID = "FG-poOJ7bHI";

interface Panel {
  label?: string;
  art: React.ReactNode;
  /** Spans both columns of the art grid. */
  wide?: boolean;
  /** Draws its own frame, so the panel adds none. */
  bare?: boolean;
}

interface Chapter {
  id: string;
  title: string;
  line: string;
  tree: TreeName;
  items: { name: string; detail: string }[];
  panels: Panel[];
  docs: { href: string; label: string };
}

const CHAPTERS: Chapter[] = [
  {
    id: "own",
    title: "Your notes are files in your repo",
    line: "Saved on this device first, then committed to GitHub under your name.",
    tree: "notes",
    items: [
      { name: "Local-first", detail: "Writes land offline and sync when you reconnect" },
      { name: "Clean commits", detail: "A burst of edits becomes one commit" },
      { name: "Real history", detail: "Every version, and who wrote each line" },
      { name: "Time machine", detail: "The notebook as it was on any date" },
      { name: "Honest conflicts", detail: "Both versions shown, and you choose" },
      { name: "Branches and pull requests", detail: "Rewrite on a branch, propose to others" },
    ],
    panels: [
      { art: <RepoWindowArt />, wide: true, bare: true },
      { label: "Offline queue", art: <OfflineArt /> },
      { label: "Conflict", art: <ConflictArt /> },
    ],
    docs: { href: "/docs/sync", label: "How sync works" },
  },
  {
    id: "write",
    title: "Write once, link everything",
    line: "Three editors over one Markdown file, and links that turn a folder into a knowledge base.",
    tree: "study",
    items: [
      { name: "Three editors", detail: "Rich text, split or raw source, same file" },
      { name: "Wikilinks and backlinks", detail: "Each backlink quotes the line it is on" },
      { name: "Offline search", detail: "Every word of every note, ranked" },
      { name: "Diagram studio", detail: "Draw Mermaid diagrams, or type them" },
      { name: "Graph, canvas, board, table", detail: "Four ways to see a folder" },
      { name: "PDFs beside notes", detail: "Quotes that cite the sentence, not the page" },
    ],
    panels: [
      { label: "Links and backlinks", art: <LinksArt />, wide: true },
      { label: "Search", art: <SearchArt /> },
      { label: "Diagram", art: <DiagramArt /> },
    ],
    docs: { href: "/docs/editor", label: "Tour the editor" },
  },
  {
    id: "learn",
    title: "A notebook that tests you back",
    line: "Turn notes into memory, and catch what your notes do not support.",
    tree: "team",
    items: [
      { name: "Flashcards in the note", detail: "Question :: Answer becomes a card" },
      { name: "Explain it back", detail: "Recall a hidden note, see what you missed" },
      { name: "Spaced reading", detail: "Highlights come back on a schedule" },
      { name: "Folder to course", detail: "Lessons in link order, with a quiz" },
      { name: "Claim checker", detail: "Flags sentences nothing supports" },
      { name: "Stale-note alerts", detail: "Notes whose facts have moved on" },
    ],
    panels: [
      { label: "Explain it back", art: <RecallArt />, wide: true },
      { label: "Flashcard", art: <FlashcardArt /> },
      { label: "Worth re-reading", art: <FreshnessArt /> },
    ],
    docs: { href: "/docs/flashcards", label: "How flashcards work" },
  },
  {
    id: "share",
    title: "Bring things in, send things out",
    line: "Clip the web, work with an AI assistant, and publish from your own repository.",
    tree: "notes",
    items: [
      { name: "Web clipper", detail: "Pages, quotes and highlights to your inbox" },
      { name: "Voice and meetings", detail: "Decisions and to-dos pulled out" },
      { name: "AI assistants", detail: "Claude reads and writes, as commits" },
      { name: "Runnable code", detail: "Output saved under the block" },
      { name: "Publish", detail: "A page, a book or a garden on GitHub Pages" },
      { name: "Export", detail: "PDF, Word, HTML or Markdown, in the browser" },
    ],
    panels: [
      { label: "An assistant in your notebook", art: <McpArt />, wide: true },
      { label: "Publish", art: <PublishArt /> },
      { label: "Export", art: <ExportArt /> },
    ],
    docs: { href: "/docs/mcp", label: "Connect an assistant" },
  },
];

export function Tour() {
  return (
    <>
      <TourIndex />
      {CHAPTERS.map((chapter, index) => (
        <ChapterSection key={chapter.id} chapter={chapter} split={index % 2 === 1} />
      ))}
    </>
  );
}

/** The four jobs, each a jump to its chapter, beside the walkthrough. */
function TourIndex() {
  return (
    <section id="tour" className="fl-anchor mx-auto w-full max-w-6xl px-6 py-24">
      <h2 className="text-balance text-center font-serif text-[clamp(2.75rem,6.5vw,5rem)] font-normal leading-[0.96] tracking-[-0.025em] text-[var(--fl-text)]">
        One notebook. Four jobs.
      </h2>
      <p className="mx-auto mt-6 max-w-xl text-balance text-center text-[17px] leading-relaxed text-[var(--fl-muted)]">
        Fork, as on GitHub. Leaf, as in a repository. Every one you connect is another leaf on the
        same tree.
      </p>

      <div className="mt-14 grid items-center gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
        <HeroVideo videoId={TOUR_VIDEO_ID} title="ForkLeaf walkthrough" />

        <ol className="border-t border-[var(--fl-border)]">
          {CHAPTERS.map((chapter) => (
            <li key={chapter.id} className="border-b border-[var(--fl-border)]">
              <SectionLink
                hash={`#${chapter.id}`}
                className="group flex items-center justify-between gap-4 py-5 font-serif text-[1.6rem] leading-[1.1] tracking-[-0.015em] text-[var(--fl-text)] transition-colors hover:text-[var(--fl-accent)] sm:text-[1.8rem]"
              >
                {chapter.title}
                <span
                  aria-hidden="true"
                  className="font-sans text-[18px] text-[var(--fl-muted)] transition-transform group-hover:translate-y-1 group-hover:text-[var(--fl-accent)]"
                >
                  ↓
                </span>
              </SectionLink>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function ChapterSection({ chapter, split }: { chapter: Chapter; split: boolean }) {
  const title = (
    <h2
      id={`${chapter.id}-title`}
      className="text-balance font-serif text-[clamp(2.4rem,5vw,3.75rem)] font-normal leading-[1] tracking-[-0.022em] text-[var(--fl-text)]"
    >
      {chapter.title}
    </h2>
  );
  const line = (
    <p className="max-w-md text-pretty text-[17px] leading-relaxed text-[var(--fl-muted)]">
      {chapter.line}
    </p>
  );
  const docs = (
    <Link
      href={chapter.docs.href}
      className="mt-7 inline-flex items-center gap-1.5 text-[15px] font-medium text-[var(--fl-accent)] hover:underline"
    >
      {chapter.docs.label} →
    </Link>
  );

  return (
    <section
      id={chapter.id}
      className="fl-anchor mx-auto w-full max-w-6xl px-6 py-24"
      aria-labelledby={`${chapter.id}-title`}
    >
      {split ? (
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="min-w-0">
            {title}
            <div className="mt-5">{line}</div>
            <Capabilities items={chapter.items} className="mt-8 sm:grid-cols-2" />
            {docs}
          </div>
          <Plate chapter={chapter} split />
        </div>
      ) : (
        <>
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end lg:gap-16">
            <div className="max-w-2xl">{title}</div>
            {line}
          </div>
          <Plate chapter={chapter} />
          <Capabilities items={chapter.items} className="mt-10 sm:grid-cols-2 lg:grid-cols-3" />
          {docs}
        </>
      )}
    </section>
  );
}

function Capabilities({ items, className }: { items: Chapter["items"]; className: string }) {
  return (
    <ul className={`grid gap-x-10 gap-y-6 ${className}`}>
      {items.map((item) => (
        <li key={item.name} className="min-w-0">
          <span className="block text-[15.5px] font-semibold text-[var(--fl-text)]">
            {item.name}
          </span>
          <span className="mt-0.5 block text-[14.5px] leading-snug text-[var(--fl-muted)]">
            {item.detail}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The chapter's pictures, laid on blue with its fork graph.
 *
 * Wide, the tree stands clear of the pictures on the right. Split, there is
 * no room beside them, so it rises behind and shows above them.
 */
function Plate({ chapter, split = false }: { chapter: Chapter; split?: boolean }) {
  // A whole window is tall enough to stand beside the two small pictures; a
  // short panel would be mostly empty there, so it goes above them.
  const tall = !split && chapter.panels.some((panel) => panel.bare);

  return (
    <div
      className={`fl-plate relative overflow-hidden rounded-3xl p-4 sm:p-8 ${
        split
          ? "pt-36 sm:pt-52 xl:-mr-16"
          : "mt-12 xl:-mx-16 pt-36 sm:pt-44 lg:p-12 lg:pr-[17.5rem]"
      }`}
    >
      <ForkTree
        name="crown"
        className={`-top-4 left-1/2 h-[500px] w-[231px] -translate-x-1/2 sm:h-[720px] sm:w-[332px] ${
          split ? "" : "lg:hidden"
        }`}
      />
      {!split && (
        <ForkTree
          name={chapter.tree}
          className="right-0 top-6 hidden h-[max(640px,100%)] lg:block"
        />
      )}

      <div
        className={`relative grid min-w-0 gap-3 sm:grid-cols-2 ${
          tall ? "xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]" : ""
        }`}
      >
        {chapter.panels.map((panel, i) => {
          const span = panel.wide
            ? `sm:col-span-2 ${tall ? "xl:col-span-1 xl:row-span-2" : ""}`
            : "";
          return panel.bare ? (
            <div key={i} className={`min-w-0 ${span}`}>
              {panel.art}
            </div>
          ) : (
            <figure key={i} className={`fl-card m-0 flex min-w-0 flex-col p-5 ${span}`}>
              {panel.label && (
                <figcaption className="mb-3 text-[13px] font-medium text-[var(--fl-muted)]">
                  {panel.label}
                </figcaption>
              )}
              <div className="my-auto min-w-0">{panel.art}</div>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
