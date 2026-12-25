"use client";

import { tabKeys, tabStop } from "@/lib/tab-keys";
import React, { useCallback, useEffect, useRef, useState } from "react";

/**
 * The hero's product demo: the editor itself, one feature at a time.
 *
 * **These are pictures of the running app, not drawings of it.** It used to be
 * the editor rebuilt in miniature here, which looked right on the day and a
 * little less right after every change to the real one. `scripts/hero-pictures.mjs`
 * opens the real editor on a made-up notebook, uses each feature, and takes the
 * picture. Run it again after changing how the editor looks.
 *
 * **They show what other notebooks do not do.** Writing, linking and searching
 * are true of everything on the shelf, so none of them is here.
 *
 * It advances on its own and never traps anybody: hover or keyboard focus stops
 * the clock, the tabs jump straight to a slide, and reduced motion turns the
 * cycling off entirely while leaving every slide reachable.
 */

/** `id` is the slide's picture in `public/hero`, and its branch in `BranchMap`. */
const SLIDES = [
  {
    id: "argument",
    label: "Argument",
    caption: "Turns an essay into its argument, and marks in red the reason with no evidence.",
  },
  {
    id: "map",
    label: "Map",
    caption: "Draws every note this one links with, on a canvas you can move around.",
  },
  {
    id: "contradictions",
    label: "Contradictions",
    caption: "Finds where two of your notes disagree: a different year, or the opposite word.",
  },
  {
    id: "blame",
    label: "Blame",
    caption: "Shows when each paragraph was written, and what else changed that day.",
  },
  {
    id: "diagram",
    label: "Diagram",
    caption: "Draw flowcharts and sequences on a canvas. They are saved as text in the note.",
  },
  {
    id: "exam",
    label: "Exam",
    caption: "Sets you a timed exam from your own notes, then says what to read again.",
  },
] as const;

/** How long each slide holds. Long enough to read it, not to wait on it. */
const HOLD_MS = 5500;

export function AppPreview() {
  const [index, setIndex] = useState(0);
  /**
   * Whether the cycle is running.
   *
   * Off while a pointer is over the frame or the keyboard is inside it — a
   * demo that changes what you are reading, while you are reading it, is the
   * reason auto-advancing carousels have the reputation they have.
   */
  const [running, setRunning] = useState(true);
  const [motion, setMotion] = useState(true);
  /** Bumped on every change so the caption and the progress tick remount. */
  const [turn, setTurn] = useState(0);

  const slide = SLIDES[index]!;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMotion(!query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const go = useCallback((next: number) => {
    setIndex(next % SLIDES.length);
    setTurn((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!running || !motion) return;
    timer.current = setTimeout(() => go(index + 1), HOLD_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [index, running, motion, go]);

  return (
    <div
      data-scene={slide.id}
      onMouseEnter={() => setRunning(false)}
      onMouseLeave={() => setRunning(true)}
      onFocusCapture={() => setRunning(false)}
      onBlurCapture={() => setRunning(true)}
    >
      <div className="mb-5 flex flex-col items-center gap-3">
        {/* Scrolls rather than wraps: labels on two rows turn a segmented
            control into a paragraph. */}
        <div
          role="tablist"
          onKeyDown={tabKeys}
          aria-label="What ForkLeaf does"
          className="fl-scrollbar-none flex max-w-full overflow-x-auto rounded-full border border-[var(--fl-border)] bg-[var(--fl-surface)] p-1"
        >
          {SLIDES.map((item, position) => {
            const selected = position === index;

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={tabStop(selected)}
                onClick={() => go(position)}
                className={`relative shrink-0 overflow-hidden rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                  selected
                    ? "bg-[var(--fl-accent)] text-[var(--fl-accent-contrast)]"
                    : "text-[var(--fl-muted)] hover:text-[var(--fl-text)]"
                }`}
              >
                {item.label}

                {selected && motion && running && (
                  <span
                    key={turn}
                    aria-hidden="true"
                    className="fl-tick absolute inset-x-0 bottom-0 h-[2px] bg-[var(--fl-accent-contrast)]/45"
                    style={{ animationDuration: `${HOLD_MS}ms` }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <p
          key={`caption-${turn}`}
          className="fl-scene-in min-h-10 min-w-0 text-center text-[13.5px] text-[var(--fl-muted)] sm:min-h-0"
        >
          {slide.caption}
        </p>
      </div>

      {/* The shape is fixed, so the page cannot jump on a timer. */}
      <div
        role="img"
        aria-label={`The ForkLeaf editor. ${slide.caption}`}
        className="relative aspect-[390/620] overflow-hidden rounded-2xl border border-[var(--fl-border-strong)] bg-[var(--fl-bg)] shadow-[var(--fl-shadow-lg)] sm:aspect-[1200/750]"
      >
        {/* The slide on show, and the next one underneath so that it is already
            here when its turn comes. */}
        {SLIDES.map((item, position) =>
          position === index || position === (index + 1) % SLIDES.length ? (
            <Picture key={item.id} id={item.id} shown={position === index} />
          ) : null,
        )}
      </div>
    </div>
  );
}

/** One slide in both themes. The one that is not in use is never downloaded. */
function Picture({ id, shown }: { id: string; shown: boolean }) {
  return (["light", "dark"] as const).map((theme) => (
    <picture key={theme} className={`fl-only-${theme}`}>
      <source media="(max-width: 639px)" srcSet={`/hero/${id}-phone-${theme}.webp`} />
      {/* eslint-disable-next-line @next/next/no-img-element -- already the right size and format */}
      <img
        src={`/hero/${id}-wide-${theme}.webp`}
        alt=""
        loading="lazy"
        decoding="async"
        className={`absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-500 ${
          shown ? "opacity-100" : "opacity-0"
        }`}
      />
    </picture>
  ));
}
