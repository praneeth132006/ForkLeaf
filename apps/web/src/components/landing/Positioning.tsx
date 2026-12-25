import React from "react";

/**
 * Where ForkLeaf sits.
 *
 * Everything else on this page describes the product. This section describes
 * the *decision* — the one a reader is actually making, which is not "is this
 * good" but "is this better than the three things I already have open".
 *
 * Written as an honest comparison rather than a competitor table with red
 * crosses in it. Every alternative here is a reasonable choice that some people
 * should keep using, and saying so is what makes the column about ForkLeaf
 * worth believing.
 */

const COMPARISONS = [
  {
    them: "A hosted notes app",
    theirStrength: "Beautiful, syncs everywhere, and someone else runs it.",
    theCatch:
      "Your writing lives in their database, in their format, behind their pricing. The export button is a promise you cannot test until you need it.",
    ours: "Your notes are already plain files in your own repository. There is no export, because there was never an import.",
  },
  {
    them: "A local folder of Markdown",
    theirStrength: "Genuinely yours, fast, and nothing can take it away.",
    theCatch:
      "It is one folder on one machine. Syncing it, versioning it and reading it on your phone are three problems you now own.",
    ours: "The same plain files, with git doing the syncing and the history, and a real editor on every device with a browser.",
  },
  {
    them: "Editing Markdown on GitHub",
    theirStrength: "The storage is already right — it is the repository itself.",
    theCatch:
      "No links between notes, no search worth the name, no diagrams you can see, and nothing at all when the train goes into a tunnel.",
    ours: "Wikilinks, backlinks, full-text search, a visual diagram builder, and an editor that keeps working offline.",
  },
] as const;

const AUDIENCES = [
  {
    who: "Engineers who already live in git",
    why: "Your notes end up in the same place as your code, reviewed with the same tools, and `git log` finally covers your thinking as well as your commits.",
  },
  {
    who: "Anyone who has been burned by a shutdown",
    why: "The failure mode of ForkLeaf disappearing is that you keep a repository full of Markdown files. That is the whole disaster.",
  },
  {
    who: "People writing documentation in the open",
    why: "The notes and the docs are the same files. Propose a change as a pull request; publish a page straight to GitHub Pages.",
  },
  {
    who: "Anyone who thinks in diagrams",
    why: "A Mermaid studio that does not make you learn Mermaid first — and the output renders on GitHub, in your README, everywhere.",
  },
] as const;

/**
 * The three things a reader already has open, what is wrong with each, and
 * what changes. One row each, so the answer lines up under the answers.
 *
 * No section wrapper and no heading of its own: {@link Why} owns both.
 */
export function PositioningBlock() {
  return (
    <div className="mt-14 border-t border-[var(--fl-border)]">
      {COMPARISONS.map((row) => (
        <article
          key={row.them}
          className="grid gap-x-12 gap-y-5 border-b border-[var(--fl-border)] py-9 lg:grid-cols-[minmax(0,4fr)_minmax(0,4fr)_minmax(0,5fr)]"
        >
          <div>
            <h3 className="font-display font-medium text-[1.45rem] leading-[1.14] tracking-[-0.03em] text-[var(--fl-text)]">
              {row.them}
            </h3>
            <p className="mt-2 text-[15px] leading-relaxed text-[var(--fl-muted)]">
              {row.theirStrength}
            </p>
          </div>
          <div>
            <p className="text-[14px] font-semibold text-[var(--fl-text)]">The catch</p>
            <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--fl-muted)]">
              {row.theCatch}
            </p>
          </div>
          <div>
            <p className="text-[14px] font-semibold text-[var(--fl-accent)]">With ForkLeaf</p>
            <p className="mt-1.5 text-[17px] leading-relaxed text-[var(--fl-text)]">{row.ours}</p>
          </div>
        </article>
      ))}
    </div>
  );
}

/** Who the answer is aimed at. On `/compare`, with the full table. */
export function AudienceBlock() {
  return (
    <div className="mt-20 border-t border-[var(--fl-border)] pt-12">
      <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--fl-text)]">
        It is probably for you if…
      </h2>

      <dl className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
        {AUDIENCES.map((audience) => (
          <div key={audience.who}>
            <dt className="text-[15.5px] font-semibold tracking-tight text-[var(--fl-text)]">
              {audience.who}
            </dt>
            <dd className="mt-1.5 max-w-md text-[14.5px] leading-relaxed text-[var(--fl-muted)]">
              {audience.why}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
