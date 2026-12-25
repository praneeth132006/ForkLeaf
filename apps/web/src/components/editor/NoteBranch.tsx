"use client";

import { extractOutline } from "@forkleaf/markdown-engine";
import React, { useEffect, useMemo, useState } from "react";
import { gently } from "@/lib/scroll-motion";

/** More dots than this and they are too close together to aim at. */
const MOST = 30;
const ROOMY = 28;
const TIGHT = 13;

export interface NoteBranchProps {
  content: string;
  /** What the note is drawn in, for following where it is scrolled to. */
  root: HTMLElement | null;
  /** Rich text is followed by scrolling; Source by the line the cursor is on. */
  rich: boolean;
  line: number | null;
  /** The notes in this folder, for a note with no headings of its own. */
  neighbours: readonly { path: string; title: string; current: boolean }[];
  onGo: (line: number) => void;
  onOpen: (path: string) => void;
}

interface Commit {
  key: string;
  label: string;
  minor: boolean;
  go: () => void;
}

/**
 * The note as a branch, down its right side: a commit for each heading, the
 * line filled as far as you have read.
 *
 * A note with fewer than two headings has nowhere to go inside it, so the
 * commits are the notes in its folder instead.
 */
export function NoteBranch({
  content,
  root,
  rich,
  line,
  neighbours,
  onGo,
  onOpen,
}: NoteBranchProps) {
  const headings = useMemo(() => {
    let found = extractOutline(content);
    for (let depth = 5; found.length > MOST && depth > 0; depth--) {
      const fewer = found.filter((entry) => entry.depth <= depth);
      if (fewer.length < 2) break;
      found = fewer;
    }
    return found.slice(0, MOST);
  }, [content]);
  const inside = headings.length > 1;

  const [scrolledTo, setScrolledTo] = useState(0);
  useEffect(() => {
    if (!root || !rich || !inside) return;
    let frame = 0;
    const look = () => {
      frame = 0;
      const top = root.getBoundingClientRect().top + Math.min(200, root.clientHeight / 3);
      const drawn = findHeadings(root, headings);
      let at = 0;
      drawn.forEach((element, index) => {
        if (element && element.getBoundingClientRect().top <= top) at = index;
      });
      setScrolledTo(at);
    };
    const soon = () => {
      frame ||= requestAnimationFrame(look);
    };
    soon();
    root.addEventListener("scroll", soon, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("scroll", soon, { capture: true });
    };
  }, [root, rich, inside, headings]);

  let commits: Commit[];
  let current: number;
  if (inside) {
    const top = Math.min(...headings.map((entry) => entry.depth));
    commits = headings.map((entry, index) => ({
      key: entry.slug,
      label: entry.text,
      minor: entry.depth > top + 1,
      go: () => {
        const element = rich && root ? findHeadings(root, headings)[index] : null;
        if (element) element.scrollIntoView({ block: "start", behavior: gently() });
        else onGo(entry.line);
      },
    }));
    current = rich
      ? Math.min(scrolledTo, commits.length - 1)
      : Math.max(
          0,
          headings.findLastIndex((entry) => entry.line <= (line ?? 1)),
        );
  } else {
    const open = Math.max(
      0,
      neighbours.findIndex((note) => note.current),
    );
    const from = Math.max(0, Math.min(open - MOST / 2, neighbours.length - MOST));
    const near = neighbours.slice(from, from + MOST);
    commits = near.map((note) => ({
      key: note.path,
      label: note.title,
      minor: false,
      go: () => onOpen(note.path),
    }));
    current = open - from;
  }
  if (commits.length < 2) return null;

  const step = Math.max(TIGHT, Math.min(ROOMY, Math.floor(400 / commits.length)));

  return (
    <div className="@container pointer-events-none absolute inset-0 z-10">
      <nav
        aria-label={inside ? "Headings in this note" : "Notes in this folder"}
        data-roomy={step >= 22 ? "" : undefined}
        className="fl-note-branch group/branch pointer-events-auto absolute right-4 top-1/2 hidden -translate-y-1/2 flex-col @4xl:flex"
      >
        {commits.map((commit, index) => {
          const here = index === current;
          const passed = index <= current;
          return (
            <button
              key={commit.key}
              type="button"
              onClick={commit.go}
              aria-current={here ? (inside ? "location" : "page") : undefined}
              style={{ height: step }}
              className="group/commit relative flex w-7 items-center justify-center focus:outline-none"
            >
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-0 left-1/2 h-1/2 w-0.5 -translate-x-1/2 transition-colors ${
                    passed ? "bg-[var(--fl-accent)]" : "bg-[var(--fl-border-strong)]"
                  }`}
                />
              )}
              {index < commits.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-1/2 h-1/2 w-0.5 -translate-x-1/2 transition-colors ${
                    index < current ? "bg-[var(--fl-accent)]" : "bg-[var(--fl-border-strong)]"
                  }`}
                />
              )}
              <span
                aria-hidden="true"
                className={`relative rounded-full border-2 transition-[width,height,background-color,border-color] duration-200 group-focus-visible/commit:ring-2 group-focus-visible/commit:ring-[var(--fl-accent)] group-focus-visible/commit:ring-offset-2 group-focus-visible/commit:ring-offset-[var(--fl-surface)] ${
                  here
                    ? "h-3.5 w-3.5 border-[var(--fl-accent)] bg-[var(--fl-accent)]"
                    : `${commit.minor ? "h-2 w-2" : "h-2.5 w-2.5"} bg-[var(--fl-surface)] ${
                        passed
                          ? "border-[var(--fl-accent)]"
                          : "border-[var(--fl-border-strong)] group-hover/commit:border-[var(--fl-accent)]"
                      }`
                }`}
              />
              <span
                className={`fl-commit-name pointer-events-none absolute right-full mr-1 max-w-56 truncate rounded-md bg-[var(--fl-surface)] px-2 py-0.5 text-[12px] whitespace-nowrap ${
                  here ? "font-medium text-[var(--fl-text)]" : "text-[var(--fl-muted)]"
                }`}
              >
                {commit.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

/** Each heading as it is drawn: the same words, and the same turn among them. */
function findHeadings(root: HTMLElement, headings: readonly { text: string }[]) {
  const drawn = [
    ...root.querySelectorAll<HTMLElement>(
      ".ProseMirror h1, .ProseMirror h2, .ProseMirror h3, .ProseMirror h4, .ProseMirror h5, .ProseMirror h6",
    ),
  ];
  let next = 0;
  return headings.map((heading) => {
    const at = drawn.findIndex(
      (element, index) => index >= next && element.textContent?.trim() === heading.text,
    );
    if (at === -1) return null;
    next = at + 1;
    return drawn[at]!;
  });
}
